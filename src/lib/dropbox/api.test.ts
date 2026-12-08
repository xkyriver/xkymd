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
})
