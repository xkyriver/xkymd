// @vitest-environment jsdom
// @vitest-environment-options { "url": "http://localhost/app/" }
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Listing, Source } from './source'
import type { Change } from './vault/index'

const file = (name: string): Change => ({ kind: 'file', path: `/N/${name}`, name, rev: '1' })

/** A fresh app whose Dropbox gives these answers, in order. */
async function start(...answers: Listing[]) {
  vi.resetModules()
  const { app } = await import('./app.svelte')
  const cursors: (string | undefined)[] = []
  app.source = {
    root: '/N',
    kind: 'dropbox',
    list: async (cursor?: string) => {
      cursors.push(cursor)
      return answers.shift()!
    },
  } as unknown as Source
  const names = () => [...app.index!.entries()].map((e) => e.name).sort()
  return { app, cursors, names }
}

// Imported after resetModules, so that instanceof matches the app's class.
async function problem(kind: 'offline' | 'not-found' | 'signed-out') {
  const { SourceError } = await import('./source')
  return new SourceError(kind, kind)
}

const full: Listing = { reset: true, cursor: '1', changes: [file('a.md'), file('b.md')] }

describe('sync', () => {
  beforeEach(() => localStorage.clear())

  it('applies the changes since the last listing', async () => {
    const { app, cursors, names } = await start(full, { reset: false, cursor: '2', changes: [file('c.md'), { kind: 'deleted', path: '/N/a.md' }] })
    await app.sync()
    expect(app.status).toBe('ready')
    const before = app.revision
    await app.sync()
    expect(names()).toEqual(['b.md', 'c.md'])
    expect(cursors).toEqual([undefined, '1'])
    expect(app.revision).toBeGreaterThan(before)
  })

  it('replaces everything after a full listing', async () => {
    const { app, names } = await start(full, { reset: true, cursor: '9', changes: [file('z.md')] })
    await app.sync()
    await app.sync()
    expect(names()).toEqual(['z.md'])
  })

  it('keeps showing the notes while offline, and recovers', async () => {
    const { app, names } = await start(full)
    await app.sync()
    const list = vi.spyOn(app.source!, 'list').mockRejectedValueOnce(await problem('offline'))
    await app.sync()
    expect(app).toMatchObject({ status: 'ready', offline: true, syncing: false })
    expect(names()).toEqual(['a.md', 'b.md'])
    list.mockResolvedValueOnce({ reset: false, cursor: '2', changes: [] })
    await app.sync()
    expect(app.offline).toBe(false)
    expect(list).toHaveBeenLastCalledWith('1')
  })

  it('asks for a folder again when the chosen one is gone', async () => {
    const { app } = await start()
    vi.spyOn(app.source!, 'list').mockRejectedValueOnce(await problem('not-found'))
    await app.sync()
    expect(app).toMatchObject({ status: 'choose-root', hasRoot: false })
  })

  it('goes to the sign-in card when Dropbox ended the session', async () => {
    const { app } = await start(full)
    await app.sync()
    vi.spyOn(app.source!, 'list').mockRejectedValueOnce(await problem('signed-out'))
    await app.sync()
    expect(app.status).toBe('signed-out')
  })

  it('explains an unexpected error without its technical text', async () => {
    const { app } = await start()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    app.fail(new TypeError('x is undefined'))
    expect(app.status).toBe('error')
    expect(app.error).toMatch(/^XkyMD could not open your notes/)
  })

  it('runs one sync at a time', async () => {
    const { app, cursors } = await start(full)
    await Promise.all([app.sync(), app.sync()])
    expect(cursors).toHaveLength(1)
  })
})
