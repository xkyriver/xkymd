import { describe, expect, it, vi } from 'vitest'
import { overLimit, readKept, type Kept, type KeptStore } from './offline'
import { SourceError } from './source'

const file = (rev?: string) => ({ key: 'k', path: '/N/a.md', rev })
const kept = (text: string, rev?: string): Kept => ({ blob: new Blob([text]), rev, used: 1 })
const offline = () => Promise.reject(new SourceError('offline', 'no network'))

function store(start?: Kept) {
  const map = new Map<string, Kept>(start ? [['k', start]] : [])
  const s: KeptStore = {
    get: async (key) => map.get(key),
    put: async (key, f) => void map.set(key, f),
    delete: async (key) => void map.delete(key),
  }
  return { map, s }
}

describe('files kept for offline reading', () => {
  it('keeps nothing, and reads nothing kept, when the user has not asked', async () => {
    const { map, s } = store(kept('old', '1'))
    const read = vi.fn(async () => new Blob(['new']))
    expect(await (await readKept({ read }, file('1'), s, () => false)).blob.text()).toBe('new')
    expect(map.get('k')?.used).toBe(1)
    await expect(readKept({ read: offline }, file('1'), s, () => false)).rejects.toThrow('no network')
  })

  it('uses the kept copy only while it is the current revision', async () => {
    const { map, s } = store(kept('one', '1'))
    const read = vi.fn(async () => new Blob(['two']))
    expect(await (await readKept({ read }, file('1'), s, () => true)).blob.text()).toBe('one')
    expect(read).not.toHaveBeenCalled()
    expect(await (await readKept({ read }, file('2'), s, () => true)).blob.text()).toBe('two')
    expect(map.get('k')?.rev).toBe('2')
  })

  it('offline, shows an older copy and says which revision it is', async () => {
    const got = await readKept({ read: offline }, file('2'), store(kept('one', '1')).s, () => true)
    expect(await got.blob.text()).toBe('one')
    expect(got.rev).toBe('1')
    await expect(readKept({ read: offline }, file('2'), store().s, () => true)).rejects.toMatchObject({ kind: 'offline' })
  })

  it('does not keep a download that ends after signing out', async () => {
    const { map, s } = store()
    let on = true
    const read = async () => {
      on = false
      return new Blob(['x'])
    }
    await readKept({ read }, file('1'), s, () => on)
    expect(map.size).toBe(0)
  })

  it('forgets a file that is gone from Dropbox', async () => {
    const { map, s } = store(kept('one', '1'))
    const read = () => Promise.reject(new SourceError('not-found', 'gone'))
    await expect(readKept({ read }, file('2'), s, () => true)).rejects.toThrow('gone')
    expect(map.size).toBe(0)
  })

  it('drops the least recently opened above the limits', () => {
    const files = [1, 2, 3, 4].map((used) => ({ key: `f${used}`, size: 10, used }))
    expect(overLimit(files, 3, 1000)).toEqual(['f1'])
    expect(overLimit(files, 10, 25)).toEqual(['f2', 'f1'])
    expect(overLimit(files)).toEqual([])
  })
})
