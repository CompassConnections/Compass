/** The name a member is called by in a conversation: the first word of their display name, or the
 *  first two when the first is an initial or a title ("J. Smith" stays "J. Smith", not "J."). */
export const getFirstName = (name: string) => {
  const parts = name.trim().split(/\s+/)
  const first = parts[0].endsWith('.') && parts.length > 1 ? parts.slice(0, 2).join(' ') : parts[0]
  return first
}
