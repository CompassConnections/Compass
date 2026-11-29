import {DEV_CONFIG} from 'common/envs/dev'
import {PROD_CONFIG} from 'common/envs/prod'

/**
 * Whether an address is one of Compass's own, and if so its canonical form.
 *
 * Written for the QR code (Martin, 2026-11-29). The code on `/referrals` follows a field the member
 * can edit, so that they can point the link at another page of the site. That also let anyone type
 * any address and get a QR code with the Compass mark in its middle: a picture that says "Compass"
 * and opens somewhere else, which is what a phishing poster needs. A code is drawn for these
 * addresses only:
 *
 *   https://compassmeet.com, https://www.compassmeet.com   production
 *   https://dev.compassmeet.com                            the dev site
 *   http(s)://localhost, http(s)://127.0.0.1, any port     a developer's own machine
 *
 * All three in every environment, so a link copied from one still draws in another.
 *
 * The host is compared whole, never by prefix or suffix: `compassmeet.com.example.org` and
 * `notcompassmeet.com` are other people's sites. An address that carries a user name
 * (`https://compassmeet.com@example.org`) is refused whatever its host, since it is written to be
 * misread. A deployed host takes `https` on its default port and nothing else.
 *
 * Returns the address as the browser's own parser writes it back, not the text that was typed, and
 * that is what gets encoded. Two readers can split an odd address in two ways
 * (`https://compassmeet.com\@example.org` is our site to a browser and theirs to an older parser);
 * the canonical form has one reading. `null` when the address is not ours.
 */
export function compassUrl(input: string): string | null {
  let parsed: URL
  try {
    parsed = new URL(input.trim())
  } catch {
    return null
  }
  if (parsed.username || parsed.password) return null

  const deployed = DEPLOYED_HOSTS.includes(parsed.hostname)
  const local = LOCAL_HOSTS.includes(parsed.hostname)
  if (deployed && parsed.protocol === 'https:' && !parsed.port) return parsed.href
  if (local && (parsed.protocol === 'http:' || parsed.protocol === 'https:')) return parsed.href
  return null
}

const DEPLOYED_HOSTS = [PROD_CONFIG.domain, `www.${PROD_CONFIG.domain}`, DEV_CONFIG.domain]
const LOCAL_HOSTS = ['localhost', '127.0.0.1']
