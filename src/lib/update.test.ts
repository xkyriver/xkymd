// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import changelog from '../../CHANGELOG.md?raw'
import { buildOf, isNewer, updates } from './update.svelte'

const page = (version: string, js: string, css = 'a') =>
  `<!doctype html><html><head><meta name="version" content="${version}"><link rel="icon" href="/favicon.svg">` +
  `<script type="module" src="/assets/app-${js}.js"></script><link rel="stylesheet" href="/assets/app-${css}.css"></head><body></body></html>`

const NEXT = '99.0.0'

describe('updates', () => {
  let version: () => Response | Promise<Response>
  let app: string
  let file: () => Response
  const publish = (v: string, build: string, js: string) => {
    version = () => Response.json({ version: v, build })
    app = page(v, js)
  }
  const script = () => new Response('', { headers: { 'Content-Type': 'text/javascript' } })

  beforeEach(async () => {
    vi.useFakeTimers()
    file = script
    vi.stubGlobal('fetch', async (path: string) => (path === '/version.json' ? version() : path === '/app/' ? new Response(app) : file()))
    document.head.innerHTML = /<head>(.*)<\/head>/.exec(page(__APP_VERSION__, 'one'))![1]
    publish(__APP_VERSION__, __APP_BUILD__, 'one')
    updates.watch()
    await updates.check()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('says nothing while the published app is the one running, or an older one', async () => {
    expect(updates.available).toBeNull()
    publish('0.0.1', 'old', 'old')
    await updates.check()
    expect(updates.available).toBeNull()
  })

  it('finds a new version, and another build of the same one', async () => {
    publish(NEXT, 'b2', 'two')
    await updates.check()
    expect(updates.available?.version).toBe(NEXT)
    publish(__APP_VERSION__, 'b3', 'three')
    await updates.check()
    expect(updates.available?.build).toBe('b3')
    publish(__APP_VERSION__, __APP_BUILD__, 'one')
    await updates.check()
    expect(updates.available).toBeNull()
  })

  it('checks every hour', async () => {
    publish(NEXT, 'b2', 'two')
    await vi.advanceTimersByTimeAsync(60 * 60_000)
    expect(updates.available?.version).toBe(NEXT)
  })

  it('waits until the new page and its files are there', async () => {
    publish(NEXT, 'b2', 'two')
    const fresh = app
    app = page(__APP_VERSION__, 'one')
    await updates.check()
    expect(updates.available).toBeNull()
    app = fresh
    file = () => new Response('', { status: 404 })
    await vi.advanceTimersByTimeAsync(60_000)
    expect(updates.available).toBeNull()
    file = () => new Response('', { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
    await vi.advanceTimersByTimeAsync(60_000)
    expect(updates.available).toBeNull()
    file = script
    await vi.advanceTimersByTimeAsync(60_000)
    expect(updates.available?.version).toBe(NEXT)
  })

  it('stays quiet after "Not now", until another version comes out', async () => {
    publish(NEXT, 'later', 'two')
    await updates.check()
    updates.dismiss()
    expect(updates.available).toBeNull()
    await updates.check()
    expect(updates.available).toBeNull()
    publish('99.0.1', 'b9', 'three')
    await updates.check()
    expect(updates.available?.version).toBe('99.0.1')
  })

  it('ignores errors, other pages and a lost connection', async () => {
    publish(NEXT, 'b2', 'two')
    for (const answer of [
      () => new Response('', { status: 503 }),
      () => new Response('<html><head><title>Hotel Wi-Fi</title></head></html>'),
      () => Response.json({}),
      () => Promise.reject(new TypeError('network')),
    ]) {
      version = answer
      await updates.check()
      expect(updates.available).toBeNull()
    }
  })

  it('compares versions by number', () => {
    const v = (version: string, build = 'a') => ({ version, build })
    expect(isNewer(v('0.10.0'), v('0.9.9'))).toBe(true)
    expect(isNewer(v('0.9.9', 'b'), v('0.10.0'))).toBe(false)
    expect(isNewer(v('1.0.0', 'b'), v('1.0.0'))).toBe(true)
  })

  it('reads the version and files of a page', () => {
    expect(buildOf(page('1.0.0', 'one'))).toEqual({ version: '1.0.0', files: ['/assets/app-a.css', '/assets/app-one.js'] })
  })
})

it('has a changelog entry for this version', () => {
  // The About window shows its date.
  expect(__APP_DATE__).toMatch(/^\d\d\/\d\d\/\d{4}$/)
  expect(changelog).toContain(`## ${__APP_VERSION__} (${__APP_DATE__.split('/').reverse().join('-')})`)
})
