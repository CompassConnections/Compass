import {lookup as lookupWithCallback, LookupAddress, LookupOptions} from 'dns'
import {lookup} from 'dns/promises'
import {omitBy} from 'lodash'
import {BlockList, isIP} from 'net'
import {Agent, fetch as pinnedFetch} from 'undici'

// Anywhere we fetch a URL somebody handed us — an imported profile page, an image inside it — the
// request leaves from inside our own network, with whatever reachability that implies. A URL that
// looks like an ordinary web page can point (directly, or via a redirect, or via a hostname whose
// DNS record says so) at `169.254.169.254`, at a database bound to a private subnet, or at a
// response that never ends. These helpers are the one place that is checked, so every fetch-a-URL
// feature gets the same treatment rather than each one remembering on its own.

export const SAFE_FETCH_TIMEOUT_MS = 15_000
const MAX_REDIRECTS = 3

/** A URL we refuse to request at all: not http(s), unresolvable, or resolving inside our network. */
export class BlockedUrlError extends Error {
  constructor(readonly url: string) {
    super(`Refusing to fetch a non-public address: ${url}`)
    this.name = 'BlockedUrlError'
  }
}

/** A response whose body is past the ceiling the caller allowed. */
export class ResponseTooLargeError extends Error {
  constructor(
    readonly url: string,
    readonly maxBytes: number,
  ) {
    super(`Response from ${url} is larger than ${maxBytes} bytes`)
    this.name = 'ResponseTooLargeError'
  }
}

/**
 * What a browser takes off a request when a redirect leaves the origin it was written for: the
 * headers that say who is asking. No caller sends one today; the day one does, a page that redirects
 * elsewhere must not be handed it. The rest (the browser string, `Accept`) goes along, as it does
 * from a browser, since the importer is refused without it.
 */
const CREDENTIAL_HEADERS = ['authorization', 'cookie', 'proxy-authorization']

/**
 * `fetch`, with every hop checked against {@link isPubliclyRoutable} and a timeout that applies to
 * each one. Redirects are followed by hand rather than by the runtime because a public URL that
 * 302s to `169.254.169.254` is the standard way to turn a fetch-this-URL feature into a
 * read-our-metadata-service one, and `redirect: 'follow'` would take that hop without asking.
 *
 * Throws {@link BlockedUrlError} for an address we will not request. Anything the network itself
 * raises (timeout, DNS failure, connection refused) comes through as it would from `fetch`.
 *
 * The check before each hop resolves the hostname, and the connection then resolves it again, so a
 * record that changes between the two (DNS rebinding) would get past a check alone. The request
 * therefore goes through {@link pinnedAgent}, whose sockets are only ever opened to addresses that
 * {@link lookupPublicAddress} resolved and accepted itself: there is no second, unchecked lookup.
 * That hook is not called for a host written as an address, which has nothing to resolve, so the
 * check before the hop is what covers those and both stay.
 *
 * This is undici's own `fetch` and not Node's global one. The global one takes a `dispatcher` too,
 * but it is the undici built into Node driving an agent of the undici installed here, two versions
 * that only happen to agree; with both from one package the pinning does not depend on the runtime.
 */
export async function safeFetch(
  url: string,
  opts: {headers?: Record<string, string>; timeoutMs?: number; maxRedirects?: number} = {},
): Promise<Response> {
  const {timeoutMs = SAFE_FETCH_TIMEOUT_MS, maxRedirects = MAX_REDIRECTS} = opts
  const given = opts.headers ?? {}
  // `node` is what the global `fetch` called itself; undici's says `undici`. Kept, so that hosts see
  // the reader they have always seen from a caller that names none.
  const namesItself = Object.keys(given).some((name) => name.toLowerCase() === 'user-agent')
  let headers: Record<string, string> = namesItself ? given : {'User-Agent': 'node', ...given}

  let next = url
  for (let hop = 0; hop <= maxRedirects; hop++) {
    if (!(await isPubliclyRoutable(next))) throw new BlockedUrlError(next)

    let response: Response
    try {
      // undici's `Response` is the class Node's global one is built from, a version apart.
      response = (await pinnedFetch(next, {
        redirect: 'manual',
        signal: AbortSignal.timeout(timeoutMs),
        headers,
        dispatcher: pinnedAgent(),
      })) as unknown as Response
    } catch (error) {
      // The name resolved to something else when the socket was opened than when it was checked.
      if (isCausedByBlockedAddress(error)) throw new BlockedUrlError(next)
      throw error
    }

    const location = response.headers.get('location')
    if (response.status >= 300 && response.status < 400 && location) {
      const target = new URL(location, next)
      if (target.origin !== new URL(next).origin) {
        headers = omitBy(headers, (_value, name) => CREDENTIAL_HEADERS.includes(name.toLowerCase()))
      }
      // Nobody reads the body of a redirect, and an unread body keeps its socket.
      try {
        await response.body?.cancel?.()
      } catch {
        // ignore
      }
      next = target.href
      continue
    }
    return response
  }

  throw new Error(`Too many redirects fetching ${url}`)
}

/**
 * The lookup the sockets of {@link pinnedAgent} are opened with: `dns.lookup`, refusing a name as
 * soon as one of its addresses is not public. The socket is then opened to the addresses returned
 * here and to nothing else, which is what makes the check hold for the connection and not only for
 * a lookup made beforehand.
 *
 * Every address is asked for and every one must pass, whatever the caller wanted: a name with a
 * public record and a private one is refused whole, as {@link isPubliclyRoutable} does, since which
 * of the two the socket would pick is not ours to say.
 */
export function lookupPublicAddress(
  hostname: string,
  options: LookupOptions,
  callback: (
    error: NodeJS.ErrnoException | null,
    address: string | LookupAddress[],
    family?: number,
  ) => void,
): void {
  lookupWithCallback(hostname, {...options, all: true}, (error, addresses) => {
    if (error) return callback(error, [])
    if (addresses.length === 0 || addresses.some(({address}) => isPrivateAddress(address))) {
      return callback(new BlockedUrlError(hostname), [])
    }
    if (options.all) return callback(null, addresses)
    callback(null, addresses[0].address, addresses[0].family)
  })
}

let agent: Agent | undefined

/** One agent for every `safeFetch`, made on first use: importing this file opens nothing. */
function pinnedAgent(): Agent {
  agent ??= new Agent({connect: {lookup: lookupPublicAddress}})
  return agent
}

/** Whether a failed fetch failed because {@link lookupPublicAddress} refused the address. */
function isCausedByBlockedAddress(error: unknown): boolean {
  // `fetch` wraps what the socket raised in a TypeError, as its `cause`; a few levels at most.
  let cause = error
  for (let depth = 0; cause && depth < 5; depth++) {
    if (cause instanceof BlockedUrlError) return true
    cause = (cause as {cause?: unknown}).cause
  }
  return false
}

/**
 * Reads at most `maxBytes` of a response body, giving up as soon as the stream goes past it rather
 * than buffering whatever the far end feels like sending. `content-length` is checked first when
 * present, but it is a claim, not a guarantee — the running total is what actually holds the line.
 */
export async function readBodyWithLimit(response: Response, maxBytes: number): Promise<Buffer> {
  const declared = Number(response.headers.get('content-length'))
  if (declared > maxBytes) throw new ResponseTooLargeError(response.url, maxBytes)

  const body = response.body
  if (!body) return Buffer.alloc(0)

  const chunks: Buffer[] = []
  let total = 0
  for await (const chunk of body as unknown as AsyncIterable<Uint8Array>) {
    total += chunk.byteLength
    if (total > maxBytes) {
      // Hang up rather than let the far end keep sending. Best-effort: a body that cannot be
      // cancelled is still one we stop reading here.
      try {
        await body.cancel?.()
      } catch {
        // ignore
      }
      throw new ResponseTooLargeError(response.url, maxBytes)
    }
    chunks.push(Buffer.from(chunk))
  }
  return Buffer.concat(chunks)
}

/** {@link readBodyWithLimit}, decoded as UTF-8 — which is what `Response.text()` does too. */
export async function readTextWithLimit(response: Response, maxBytes: number): Promise<string> {
  return (await readBodyWithLimit(response, maxBytes)).toString('utf8')
}

/** True for an http(s) URL whose host resolves to an address outside our own network. */
export async function isPubliclyRoutable(url: string): Promise<boolean> {
  let hostname: string
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false
    hostname = parsed.hostname.replace(/^\[|]$/g, '')
  } catch {
    return false
  }

  if (isIP(hostname)) return !isPrivateAddress(hostname)

  try {
    const addresses = await lookup(hostname, {all: true})
    return addresses.length > 0 && addresses.every(({address}) => !isPrivateAddress(address))
  } catch {
    return false
  }
}

/**
 * The IPv4 ranges that are not the public internet, from IANA's special-purpose registry. No site
 * anybody can publish a profile on has an address in one of them.
 */
const PRIVATE_IPV4_RANGES: [string, number][] = [
  ['0.0.0.0', 8], // "this network"
  ['10.0.0.0', 8], // private
  ['100.64.0.0', 10], // carrier-grade NAT
  ['127.0.0.0', 8], // loopback
  ['169.254.0.0', 16], // link-local, incl. the cloud metadata endpoint
  ['172.16.0.0', 12], // private
  ['192.0.0.0', 24], // IETF protocol assignments
  ['192.0.2.0', 24], // documentation
  ['192.88.99.0', 24], // 6to4 relays, retired
  ['192.168.0.0', 16], // private
  ['198.18.0.0', 15], // benchmarking
  ['198.51.100.0', 24], // documentation
  ['203.0.113.0', 24], // documentation
  ['224.0.0.0', 3], // multicast and reserved, up to 255.255.255.255
]

/**
 * For IPv6 the list is the other way round: the public internet is `2000::/3` and nothing else, so
 * all the rest is refused in three blocks, and then the ranges inside `2000::/3` that are not hosts.
 *
 * The first block is where every way of writing an IPv4 address as an IPv6 one lives: IPv4-mapped
 * (`::ffff:169.254.169.254`, which the kernel connects to as IPv4, and which `new URL()` rewrites to
 * `::ffff:a9fe:a9fe` before anyone can match it as text), IPv4-compatible, and NAT64 (`64:ff9b::`).
 * They are refused whatever address they carry: no page is published at one. The cost is a machine
 * whose only way to an IPv4 site is NAT64 (an IPv6-only network with DNS64), which cannot import
 * from such a site; Cloud Run is not one.
 */
const PRIVATE_IPV6_RANGES: [string, number][] = [
  ['::', 3], // unspecified, loopback, IPv4-mapped, IPv4-compatible, NAT64, discard-only
  ['4000::', 2], // not allocated
  ['8000::', 1], // not allocated, unique local, link-local, site-local, multicast
  ['2001::', 23], // IETF protocol assignments: Teredo, benchmarking, ORCHID
  ['2001:db8::', 32], // documentation
  ['2002::', 16], // 6to4, which carries an IPv4 address too
  ['3fff::', 20], // documentation
]

/**
 * Two lists and not one: a `BlockList` reads an IPv4 address as its IPv4-mapped IPv6 form when it
 * tries an IPv6 rule, so with `::/3` in the same list every IPv4 address would be refused.
 */
const blockListOf = (ranges: [string, number][], family: 'ipv4' | 'ipv6') => {
  const list = new BlockList()
  for (const [network, prefix] of ranges) list.addSubnet(network, prefix, family)
  return list
}
const PRIVATE_IPV4 = blockListOf(PRIVATE_IPV4_RANGES, 'ipv4')
const PRIVATE_IPV6 = blockListOf(PRIVATE_IPV6_RANGES, 'ipv6')

function isPrivateAddress(address: string): boolean {
  const family = isIP(address)
  if (family === 4) return PRIVATE_IPV4.check(address, 'ipv4')
  if (family === 6) return PRIVATE_IPV6.check(address, 'ipv6')
  // Not an address at all: nothing we can vouch for.
  return true
}
