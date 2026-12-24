import {IncomingMessage} from 'node:http'
import {isIPv6} from 'node:net'

// The limits that never reach a client. The ones a client can run into (message size, topics,
// message rate) are in common/src/api/websockets.ts. All of them are in docs/websocket-auth.md.

// What a connection may have waiting to be sent before the server ends it. An ack is about 40 bytes and
// a broadcast a few kB, so a connection this far behind is not reading: either it is gone, or it is
// someone making the server queue answers until its memory runs out.
export const WS_MAX_BUFFERED_BYTES = 256 * 1024

// Open connections one address may hold on one instance. A member has one per tab.
// `WS_MAX_CONNECTIONS_PER_ADDRESS` on the Cloud Run service overrides it.
export const WS_MAX_CONNECTIONS_PER_ADDRESS = 20

export const maxConnectionsPerAddress = () => {
  const override = Number(process.env.WS_MAX_CONNECTIONS_PER_ADDRESS)
  return override > 0 ? override : WS_MAX_CONNECTIONS_PER_ADDRESS
}

/**
 * The client's address as Cloud Run saw it: the rightmost X-Forwarded-For entry, which Google's front
 * end appends. Everything to its left is whatever the client chose to send, so it is not read. The same
 * rule as `getIp` in shared/analytics, for the upgrade request, which is not an Express one.
 */
export const clientAddress = (req: Pick<IncomingMessage, 'headers' | 'socket'>) => {
  const forwarded = [req.headers['x-forwarded-for'] ?? []]
    .flat()
    .join(',')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  return forwarded.at(-1) ?? req.socket.remoteAddress ?? ''
}

// The eight groups of an IPv6 address as numbers, or undefined for anything else.
const ipv6Groups = (address: string) => {
  const bare = address.split('%')[0]
  if (!isIPv6(bare)) return undefined
  const groupsOf = (part: string) =>
    (part ? part.split(':') : []).flatMap((group) => {
      if (!group.includes('.')) return [parseInt(group, 16)]
      // A dotted IPv4 tail stands for two groups.
      const [a, b, c, d] = group.split('.').map(Number)
      return [a * 256 + b, c * 256 + d]
    })
  const [head, tail] = bare.split('::')
  const start = groupsOf(head)
  const end = tail === undefined ? [] : groupsOf(tail)
  const zeros = new Array<number>(Math.max(0, 8 - start.length - end.length)).fill(0)
  return [...start, ...zeros, ...end]
}

/**
 * What the per-address limit counts by: the address itself for IPv4, the /64 for IPv6. One customer
 * line is usually given a whole /64, which is 2^64 addresses to open connections from.
 */
export const addressGroup = (address: string) => {
  const groups = ipv6Groups(address)
  if (!groups) return address
  // An IPv4 address written as IPv6 (::ffff:203.0.113.7) is that IPv4 address.
  if (groups.slice(0, 5).every((group) => group === 0) && groups[5] === 0xffff) {
    return [groups[6] >> 8, groups[6] & 255, groups[7] >> 8, groups[7] & 255].join('.')
  }
  return (
    groups
      .slice(0, 4)
      .map((group) => group.toString(16))
      .join(':') + '::/64'
  )
}
