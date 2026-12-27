// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SourceError } from './source'
import { excerpt, hasTag, NoteTexts, type KeptText, type TextStore } from './texts.svelte'
import { VaultIndex, type Entry } from './vault/index'

const note = (name: string, rev = '1'): Entry => ({ kind: 'file', path: `/N/${name}.md`, name: `${name}.md`, rev })

function memory() {
  const map = new Map<string, KeptText>()
  const store: TextStore = {
    all: async (prefix) => [...map].filter(([k]) => k.startsWith(prefix + '|')).map(([, v]) => v),
    get: async (key) => map.get(key),
    put: async (key, v) => void map.set(key, v),
    delete: async (key) => void map.delete(key),
    clear: async () => map.clear(),
  }
  return { map, store }
}

async function start(store: TextStore) {
  const texts = new NoteTexts(store)
  texts.open('a')
  await texts.setOn(true)
  return texts
}

describe('the texts kept for searching', () => {
  beforeEach(() => localStorage.clear())

  it('keeps nothing until the user asks', async () => {
    const { map, store } = memory()
    const read = vi.fn(async () => new Blob(['x']))
    await new NoteTexts(store).update(new VaultIndex('/N', [note('a')]), read)
    expect(read).not.toHaveBeenCalled()
    expect(map.size).toBe(0)
  })

  it('downloads only what changed, and forgets what is gone', async () => {
    const { map, store } = memory()
    const read = vi.fn(async (path: string) => new Blob([`text of ${path}`]))
    await (await start(store)).update(new VaultIndex('/N', [note('a'), note('b'), note('c')]), read)
    expect(read).toHaveBeenCalledTimes(3)

    // Another visit.
    read.mockClear()
    const texts = await start(store)
    const index = new VaultIndex('/N', [note('a'), note('b', '2')])
    await texts.update(index, read)
    expect(read.mock.calls).toEqual([['/N/b.md']])
    expect([...map.keys()].sort()).toEqual(['a|/n/a.md', 'a|/n/b.md'])
    expect(texts).toMatchObject({ done: 2, total: 2, busy: false })
    expect((await texts.search('text', index)).map((e) => e.name).sort()).toEqual(['a.md', 'b.md'])
  })

  it('drops a download that ends after it was turned off', async () => {
    const { map, store } = memory()
    const texts = await start(store)
    let finish = (_: Blob) => {}
    const work = texts.update(new VaultIndex('/N', [note('a')]), () => new Promise((r) => (finish = r)))
    await vi.waitFor(() => expect(texts.total).toBe(1))
    await new Promise((r) => setTimeout(r))
    await texts.setOn(false)
    finish(new Blob(['secret']))
    await work
    expect(map.size).toBe(0)
  })

  it('stops without a connection, and goes on at the next sync', async () => {
    const { store } = memory()
    const texts = await start(store)
    const index = new VaultIndex('/N', Array.from({ length: 30 }, (_, i) => note(`n${i}`)))
    const read = vi.fn(async (_: string): Promise<Blob> => Promise.reject(new SourceError('offline', 'x')))
    await texts.update(index, read)
    expect(read.mock.calls.length).toBeLessThan(15)
    expect(texts).toMatchObject({ done: 0, total: 30 })
    await texts.update(index, async () => new Blob(['x']))
    expect(texts.done).toBe(30)
  })

  it('tries again a download that was refused', async () => {
    const { store } = memory()
    const texts = await start(store)
    let refused = 0
    await texts.update(new VaultIndex('/N', Array.from({ length: 20 }, (_, i) => note(`n${i}`))), async () => {
      if (refused < 3) {
        refused++
        throw new SourceError('offline', 'x')
      }
      return new Blob(['x'])
    })
    expect(texts.done).toBe(20)
  })

  it('finds every word, whatever the accents, with the whole text first', async () => {
    const { store } = memory()
    const texts = await start(store)
    const all: Record<string, string> = { a: 'Reunião do plano, e outra reunião', b: 'plano da REUNIAO de hoje', c: 'só o plano', d: 'reunião do plano' }
    const index = new VaultIndex('/N', Object.keys(all).map((n) => note(n)))
    await texts.update(index, async (path) => new Blob([all[path.slice(3, 4)]]))
    const names = async (q: string) => (await texts.search(q, index)).map((e) => e.name[0])
    expect((await names('reuniao do plano')).sort()).toEqual(['a', 'd'])
    expect((await names('plano reuniao')).sort()).toEqual(['a', 'b', 'd'])
    expect(await names('nada')).toEqual([])
  })
})

describe('tags', () => {
  it('are in the text or the properties, also nested, but not words or code', () => {
    expect(hasTag('a #work, b', 'work')).toBe(true)
    expect(hasTag('#work/plan', 'work')).toBe(true)
    expect(hasTag('---\ntags: [home, work]\n---\nx', 'work')).toBe(true)
    expect(hasTag('work and #workshop and a#work', 'work')).toBe(false)
    expect(hasTag('```\n#work\n```\n`#work`', 'work')).toBe(false)
  })
})

describe('excerpts', () => {
  it('show the line with the text, cut around it', () => {
    expect(excerpt('# Title\n\n- the Cópia is here\n', 'copia')).toBe('the Cópia is here')
    const long = excerpt(`${'word '.repeat(100)}needle ${'more '.repeat(100)}`, 'needle')
    expect(long).toMatch(/^….*needle.*…$/)
    expect(long.length).toBeLessThan(165)
    expect(excerpt('nothing', 'needle')).toBe('')
  })
})
