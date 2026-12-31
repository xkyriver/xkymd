import { afterEach, describe, expect, it, vi } from 'vitest'
import { DropboxSource, headerArg } from './api'
import type { Session } from './auth'

const session = { accessToken: async () => 'token' } as unknown as Session

describe('DropboxSource', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('never asks Dropbox for files outside the root', async () => {
    const fetch = vi.fn(async () => new Response('x'))
    vi.stubGlobal('fetch', fetch)
    const source = new DropboxSource(session, '/PKM')
    for (const path of ['/Private/secret.md', '/PKM/../Private/secret.md', '/PKMX/a.md', '/../x']) {
      await expect(source.read(path)).rejects.toThrow('only opens files inside /PKM')
      await expect(source.link(path)).rejects.toThrow('only opens files inside /PKM')
    }
    expect(fetch).not.toHaveBeenCalled()
    await source.read('/pkm/IT/a.md')
    expect(fetch).toHaveBeenCalledOnce()
  })

  it('escapes non-ASCII paths in the API header', () => {
    expect(headerArg({ path: '/PKM/Reunião.md' })).toBe('{"path":"/PKM/Reuni\\u00e3o.md"}')
  })

  const json = (body: unknown, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers })
  const md = (name: string) => ({ '.tag': 'file', name, path_display: `/N/${name}`, path_lower: `/n/${name}`, rev: '1' })

  /** Answers requests in order and records which endpoint each one asked. */
  function answers(...list: Response[]): string[] {
    const asked: string[] = []
    vi.stubGlobal('fetch', async (url: string) => {
      asked.push(url.split('/2/')[1])
      return list.shift()!
    })
    return asked
  }

  it('lists every page, then only the changes', async () => {
    const source = new DropboxSource(session, '/N')
    const asked = answers(
      json({ entries: [md('a.md')], cursor: '1', has_more: true }),
      json({ entries: [md('b.md')], cursor: '2', has_more: false }),
      json({ entries: [{ '.tag': 'deleted', name: 'a.md', path_display: '/N/a.md', path_lower: '/n/a.md' }], cursor: '3', has_more: false }),
    )
    const all = await source.list()
    expect(all).toMatchObject({ reset: true, cursor: '2' })
    expect(all.changes.map((c) => c.path)).toEqual(['/N/a.md', '/N/b.md'])
    expect(await source.list('2')).toEqual({ reset: false, cursor: '3', changes: [{ kind: 'deleted', path: '/N/a.md' }] })
    expect(asked).toEqual(['files/list_folder', 'files/list_folder/continue', 'files/list_folder/continue'])
  })

  it('lists everything again when Dropbox no longer knows the cursor', async () => {
    answers(json({ error_summary: 'reset/..' }, 409), json({ entries: [md('a.md')], cursor: 'new', has_more: false }))
    expect(await new DropboxSource(session, '/N').list('old')).toMatchObject({ reset: true, cursor: 'new' })
  })

  it('searches the root for the word of a tag', async () => {
    const fetch = vi.fn(async (_url: string, _init: RequestInit) => json({ matches: [{ metadata: { '.tag': 'metadata', metadata: md('a.md') } }] }))
    vi.stubGlobal('fetch', fetch)
    const found = await new DropboxSource(session, '/N').searchContent('#work/plan')
    expect(found.map((e) => e.path)).toEqual(['/N/a.md'])
    expect(JSON.parse(fetch.mock.calls[0][1].body as string)).toMatchObject({ query: 'work/plan', options: { path: '/N' } })
  })

  it('downloads at most ten files at once, also after one fails', async () => {
    let now = 0
    let most = 0
    vi.stubGlobal('fetch', async () => {
      most = Math.max(most, ++now)
      await new Promise((r) => setTimeout(r, 1))
      now--
      if (most < 3) throw new TypeError('network')
      return new Response('x')
    })
    const source = new DropboxSource(session, '/N')
    const all = await Promise.allSettled(Array.from({ length: 35 }, (_, i) => source.read(`/N/${i}.md`)))
    expect(all).toHaveLength(35)
    expect(most).toBe(10)
    await source.read('/N/last.md')
  })

  it('refreshes a rejected token once, then asks to sign in again', async () => {
    const accessToken = vi.fn(async () => 'token')
    const source = new DropboxSource({ accessToken } as unknown as Session, '/N')
    answers(json({}, 401), new Response('text'))
    expect(await (await source.read('/N/a.md')).text()).toBe('text')
    expect(accessToken.mock.calls).toEqual([[false], [true]])
    answers(json({}, 401), json({}, 401))
    await expect(source.read('/N/a.md')).rejects.toMatchObject({ kind: 'signed-out' })
  })

  it('waits as long as Dropbox says when it is asked too often', async () => {
    vi.useFakeTimers()
    try {
      const asked = answers(json({}, 429, { 'Retry-After': '7' }), new Response('text'))
      const read = new DropboxSource(session, '/N').read('/N/a.md')
      await vi.advanceTimersByTimeAsync(6900)
      expect(asked).toHaveLength(1)
      await vi.advanceTimersByTimeAsync(200)
      expect(await (await read).text()).toBe('text')
    } finally {
      vi.useRealTimers()
    }
  })

  it('tells a lost connection from a file that is gone', async () => {
    const source = new DropboxSource(session, '/N')
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('network')))
    await expect(source.read('/N/a.md')).rejects.toMatchObject({ kind: 'offline' })
    answers(json({ error_summary: 'path/not_found/..' }, 409))
    await expect(source.read('/N/a.md')).rejects.toMatchObject({ kind: 'not-found' })
  })

  it('keeps what Dropbox answered out of the message', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    answers(json({ error_summary: 'path/restricted_content/..' }, 409))
    const error = await new DropboxSource(session, '/N').read('/N/a.md').catch((e) => e)
    expect(error).toMatchObject({ kind: 'other', status: 409 })
    expect(error.message).toMatch(/^Dropbox could not do this/)
    expect(log.mock.calls[0][0]).toContain('restricted_content')
    log.mockRestore()
  })
})
