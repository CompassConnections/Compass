import {readFileSync} from 'fs'
import {join} from 'path'
import {runInNewContext} from 'vm'

/**
 * The push handler of `public/service-worker.js`. A private message is appended to its
 * conversation's notification (docs/push-notifications.md); every other push replaces the previous
 * one with the same tag, as before.
 *
 * The worker is a plain script run against a fake `self`: a registration that keeps the shown
 * notifications by tag, the way a browser does.
 */

type Shown = {title: string; tag?: string; body: string; data: any; renotify?: boolean}

function loadWorker() {
  const handlers: Record<string, (event: any) => void> = {}
  const shown: Shown[] = []
  const registration = {
    showNotification: jest.fn(async (title: string, options: any) => {
      // A notification with the same tag replaces the one showing.
      const index = options.tag ? shown.findIndex((n) => n.tag === options.tag) : -1
      if (index >= 0) shown.splice(index, 1)
      shown.push({title, ...options})
    }),
    getNotifications: jest.fn(async ({tag}: {tag: string}) => shown.filter((n) => n.tag === tag)),
  }
  // The open tabs. Opening a page takes a moment and then adds its tab, as in a browser.
  const tabs: {url: string; focus: jest.Mock}[] = []
  const clients = {
    openWindow: jest.fn(async (url: string) => {
      await new Promise((resolve) => setTimeout(resolve, 5))
      tabs.push({url: new URL(url, 'https://compass.test').href, focus: jest.fn()})
    }),
    matchAll: jest.fn(async () => [...tabs]),
    claim: jest.fn(),
  }
  const self = {
    addEventListener: (type: string, handler: (event: any) => void) => (handlers[type] = handler),
    registration,
    skipWaiting: jest.fn(),
    clients,
    location: {origin: 'https://compass.test'},
  }
  const source = readFileSync(join(__dirname, '..', '..', 'public', 'service-worker.js'), 'utf8')
  runInNewContext(source, {self, clients, URL, console: {log: () => {}}})

  const push = async (payload: object) => {
    let done: Promise<unknown> = Promise.resolve()
    handlers.push({data: {json: () => payload}, waitUntil: (p: Promise<unknown>) => (done = p)})
    await done
  }
  const click = async (notification: {data: unknown}) => {
    let done: Promise<unknown> = Promise.resolve()
    handlers.notificationclick({
      notification: {...notification, close: jest.fn()},
      waitUntil: (p: Promise<unknown>) => (done = p),
    })
    await done
  }
  return {push, click, shown, clients, registration, tabs}
}

const message = (body: string, channelId = 1) => ({
  title: 'Alice',
  body,
  url: `/messages/${channelId}`,
  collapseKey: `channel-${channelId}`,
  conversation: true,
})

describe('service worker push', () => {
  it('appends the messages of one conversation to its notification', async () => {
    const worker = loadWorker()

    await worker.push(message('Hi!'))
    await worker.push(message('Are you free on Saturday?'))

    expect(worker.shown).toHaveLength(1)
    expect(worker.shown[0]).toMatchObject({
      title: 'Alice',
      tag: 'channel-1',
      body: 'Hi!\nAre you free on Saturday?',
      data: {url: '/messages/1', lines: ['Hi!', 'Are you free on Saturday?']},
      // A replaced notification is silent unless asked to alert again.
      renotify: true,
    })
  })

  it('shows a first message alone, in full, without re-alerting', async () => {
    const worker = loadWorker()
    const long = 'word '.repeat(40).trim()

    await worker.push(message(long))

    expect(worker.shown[0]).toMatchObject({body: long, renotify: false})
  })

  it('keeps conversations apart', async () => {
    const worker = loadWorker()

    await worker.push(message('Hi!', 1))
    await worker.push(message('Hello', 2))

    expect(worker.shown.map((n) => [n.tag, n.body])).toEqual([
      ['channel-1', 'Hi!'],
      ['channel-2', 'Hello'],
    ])
  })

  it('keeps the last five messages and cuts long lines short', async () => {
    const worker = loadWorker()
    for (let i = 1; i <= 7; i++) await worker.push(message(`Message ${i} ${'x'.repeat(100)}`))

    const lines = worker.shown[0].body.split('\n')
    expect(lines).toHaveLength(5)
    expect(lines[0]).toMatch(/^Message 3 x+…$/)
    expect(lines[4]).toMatch(/^Message 7 /)
    for (const line of lines) expect(line.length).toBeLessThanOrEqual(80)
    // The full texts are kept, so a later cut is always made from the original.
    expect(worker.shown[0].data.lines[4]).toBe(`Message 7 ${'x'.repeat(100)}`)
  })

  // A notification shown by the worker before merging existed holds its URL as data.
  it('builds on a notification of the older form', async () => {
    const worker = loadWorker()
    worker.shown.push({title: 'Alice', tag: 'channel-1', body: 'Earlier', data: '/messages/1'})

    await worker.push(message('Later'))

    expect(worker.shown[0]).toMatchObject({
      body: 'Earlier\nLater',
      data: {lines: ['Earlier', 'Later']},
    })
  })

  it('still replaces every other push with the next one of the same tag', async () => {
    const worker = loadWorker()
    const alert = (body: string) => ({
      title: 'New matches',
      body,
      url: '/search',
      collapseKey: 'search-alerts',
    })

    await worker.push(alert('2 new profiles'))
    await worker.push(alert('3 new profiles'))

    expect(worker.registration.getNotifications).not.toHaveBeenCalled()
    expect(worker.shown).toEqual([
      expect.objectContaining({body: '3 new profiles', data: '/search', tag: 'search-alerts'}),
    ])
    expect(worker.shown[0]).not.toHaveProperty('renotify')
  })

  it('opens the URL of both notification forms on click', async () => {
    const worker = loadWorker()

    await worker.click({data: '/search'})
    await worker.click({data: {url: '/messages/1', lines: ['Hi!']}})

    expect(worker.clients.openWindow.mock.calls).toEqual([['/search'], ['/messages/1']])
  })

  // Chrome on a Linux desktop sent one click per update of the notification, so a conversation with
  // two messages opened in two tabs.
  it('opens the conversation once when one click arrives as several events', async () => {
    const worker = loadWorker()
    const notification = {data: {url: '/messages/1', lines: ['Hi!', 'Are you free on Saturday?']}}

    await Promise.all([worker.click(notification), worker.click(notification)])

    expect(worker.clients.openWindow).toHaveBeenCalledTimes(1)
    expect(worker.tabs).toHaveLength(1)
  })

  it('brings forward a tab already on the conversation instead of opening another', async () => {
    const worker = loadWorker()

    await worker.click({data: {url: '/messages/1', lines: ['Hi!']}})
    await worker.click({data: {url: '/messages/1', lines: ['Hi!', 'Still there?']}})
    await worker.click({data: {url: '/messages/2', lines: ['Hello']}})

    expect(worker.clients.openWindow.mock.calls).toEqual([['/messages/1'], ['/messages/2']])
    expect(worker.tabs[0].focus).toHaveBeenCalledTimes(1)
  })
})
