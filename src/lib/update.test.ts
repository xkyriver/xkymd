// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import changelog from '../../CHANGELOG.md?raw'
import { buildOf, updates } from './update.svelte'

const page = (version: string, js: string, css = 'a') =>
  `<!doctype html><html><head><meta name="version" content="${version}"><link rel="icon" href="/favicon.svg">` +
  `<script type="module" src="/assets/app-${js}.js"></script><link rel="stylesheet" href="/assets/app-${css}.css"></head><body></body></html>`

describe('updates', () => {
  let published: () => Promise<Response>
  let file: () => Response
  const publish = (html: string, status = 200) => (published = async () => new Response(html, { status }))
  const script = () => new Response('', { headers: { 'Content-Type': 'text/javascript' } })

  beforeEach(async () => {
    vi.useFakeTimers()
    file = script
    vi.stubGlobal('fetch', async (path: string) => (path === '/app/' ? published() : file()))
    document.head.innerHTML = buildHead(page('1.0.0', 'one'))
    publish(page('1.0.0', 'one'))
    updates.watch()
    await updates.check()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })
  const buildHead = (html: string) => /<head>(.*)<\/head>/.exec(html)![1]

  it('says nothing while the published app is the one running', () => {
    expect(updates.available).toBeNull()
  })

  it('finds a new version, and a change without a new number', async () => {
    publish(page('1.1.0', 'two'))
    await updates.check()
    expect(updates.available?.version).toBe('1.1.0')
    publish(page('1.0.0', 'one', 'b'))
    await updates.check()
    expect(updates.available?.version).toBe('1.0.0')
    publish(page('1.0.0', 'one'))
    await updates.check()
    expect(updates.available).toBeNull()
  })

  it('checks every hour', async () => {
    publish(page('1.1.0', 'two'))
    await vi.advanceTimersByTimeAsync(60 * 60_000)
    expect(updates.available?.version).toBe('1.1.0')
  })

  it('waits until the new files are there', async () => {
    publish(page('1.1.0', 'two'))
    file = () => new Response('', { status: 404 })
    await updates.check()
    expect(updates.available).toBeNull()
    file = () => new Response('', { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
    await vi.advanceTimersByTimeAsync(60_000)
    expect(updates.available).toBeNull()
    file = script
    await vi.advanceTimersByTimeAsync(60_000)
    expect(updates.available?.version).toBe('1.1.0')
  })

  it('ignores errors, other pages and a lost connection', async () => {
    publish(page('1.1.0', 'two'), 503)
    await updates.check()
    publish('<html><head><title>Hotel Wi-Fi</title></head></html>')
    await updates.check()
    published = () => Promise.reject(new TypeError('network'))
    await updates.check()
    expect(updates.available).toBeNull()
  })

  it('reads the version and files of a page', () => {
    expect(buildOf(page('1.0.0', 'one'))).toEqual({ version: '1.0.0', files: ['/assets/app-a.css', '/assets/app-one.js'] })
  })
})

it('has a changelog entry for this version', () => {
  expect(changelog).toContain(`## ${__APP_VERSION__} (`)
})
