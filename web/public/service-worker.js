console.log('SW loaded')

// const CACHE_NAME = 'compass-cache-v1';

self.addEventListener('install', (event) => {
  console.log('SW installing…')
  event.waitUntil(self.skipWaiting())
})

self.addEventListener('activate', (event) => {
  console.log('SW activated!')
  event.waitUntil(self.clients.claim())
})

self.addEventListener('fetch', (_event) => {
  // const url = new URL(event.request.url);
  //
  // // Ignore Next.js dev HMR and static chunks
  // if (url.pathname.startsWith('/_next/') || url.pathname.startsWith('/__next/')) {
  //     return;
  // }
  //
  // event.respondWith(
  //     caches.match(event.request).then((cachedResponse) => {
  //         if (cachedResponse) return cachedResponse;
  //
  //         return fetch(event.request).then((networkResponse) => {
  //             return caches.open(CACHE_NAME).then((cache) => {
  //                 // Only cache GET requests to same-origin
  //                 if (event.request.method === 'GET' && event.request.url.startsWith(self.location.origin)) {
  //                     cache.put(event.request, networkResponse.clone());
  //                 }
  //                 return networkResponse;
  //             });
  //         });
  //     })
  // );
})

// A conversation's notification holds its last few messages, one per line, the way messaging apps
// show them. Each line is cut short once there is more than one. See docs/push-notifications.md.
const MAX_MESSAGE_LINES = 5
const MAX_LINE_LENGTH = 80

function truncateLine(text) {
  const line = String(text).replace(/\s+/g, ' ').trim()
  return line.length > MAX_LINE_LENGTH ? line.slice(0, MAX_LINE_LENGTH - 1) + '…' : line
}

// The messages of the notification already showing for this tag, oldest first. A notification
// shown before this merging existed holds its URL as data and a single message as body.
function previousMessages(notification) {
  if (!notification) return []
  const lines = notification.data && notification.data.lines
  if (Array.isArray(lines)) return lines
  return notification.body ? [notification.body] : []
}

async function conversationNotificationOptions(options) {
  let existing
  try {
    const open = await self.registration.getNotifications({tag: options.tag})
    existing = open[open.length - 1]
  } catch (_err) {
    // getNotifications is missing or failed: show the message on its own.
  }
  const lines = [...previousMessages(existing), options.body].slice(-MAX_MESSAGE_LINES)
  return {
    ...options,
    body: lines.length > 1 ? lines.map(truncateLine).join('\n') : lines[0],
    data: {url: options.data, lines},
    // A notification replacing another with the same tag is silent unless asked to alert again.
    renotify: !!existing,
  }
}

// Listen for push events
self.addEventListener('push', (event) => {
  const data = event.data?.json() || {}
  event.waitUntil(showPush(data))
})

async function showPush(data) {
  const title = data.title || 'Notification'
  let options = {
    body: data.body || 'You have a new message',
    icon: '/icons/icon-192x192.png',
    badge: '/icons/badge-72x72.png',
    data: data.url || '/',
    // Notifications sharing a tag replace each other, so a conversation only ever
    // occupies one slot instead of stacking one entry per message.
    tag: data.collapseKey || undefined,
  }
  // A private message is appended to its conversation's notification instead of replacing it.
  if (data.conversation && options.tag) {
    options = await conversationNotificationOptions(options)
  }
  return self.registration.showNotification(title, options)
}

// The URL a notification opens: its data is the URL itself, or {url, lines} for a conversation.
function notificationUrl(notification) {
  const data = notification.data
  if (typeof data === 'string') return data
  return (data && data.url) || '/'
}

// Whether a tab is on the page a notification opens: same origin and path, whatever the query or a
// trailing slash.
function isOnPage(client, target) {
  try {
    const url = new URL(client.url)
    const path = (pathname) => pathname.replace(/\/+$/, '')
    return url.origin === target.origin && path(url.pathname) === path(target.pathname)
  } catch (_err) {
    return false
  }
}

// A tab already on the page is brought forward instead of opening the page a second time.
async function focusOrOpen(url) {
  let existing
  try {
    const target = new URL(url, self.location.origin)
    const windows = await self.clients.matchAll({type: 'window', includeUncontrolled: true})
    existing = windows.find((client) => isOnPage(client, target))
  } catch (_err) {
    // matchAll is missing or failed: open the page.
  }
  if (existing && existing.focus) return existing.focus()
  return self.clients.openWindow(url)
}

// The page being opened for each URL, while that is under way. One click can reach this worker as
// several events: a notification that was updated once per message has been seen to send one click
// per update (Chrome on a Linux desktop), which opened the conversation in as many tabs as it held
// messages. The events of one click arrive together, so they share the first one's open; a later
// click finds the tab through focusOrOpen.
const opening = new Map()

function openOnce(url) {
  let pending = opening.get(url)
  if (!pending) {
    const clear = () => opening.delete(url)
    pending = focusOrOpen(url)
    pending.then(clear, clear)
    opening.set(url, pending)
  }
  return pending
}

// Handle notification clicks
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(openOnce(notificationUrl(event.notification)))
})
