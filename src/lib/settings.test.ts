// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { DemoSource } from './demo/source'
import { applyTheme, loadPropertiesOpen, loadRoot, loadTheme, savePropertiesOpen, saveRoot, saveTheme } from './settings'

describe('root choice', () => {
  it('is remembered per account, with "" for the whole Dropbox', () => {
    expect(loadRoot('a')).toBeNull()
    saveRoot('a', '')
    saveRoot('b', '/PKM/')
    expect(loadRoot('a')).toBe('')
    expect(loadRoot('b')).toBe('/PKM')
  })

  it('limits what a source lists and reads', async () => {
    const source = new DemoSource('/Demo/Projects')
    const { changes } = await source.list()
    expect(changes.map((c) => c.path).sort()).toEqual(['/Demo/Projects/Server runbook.md', '/Demo/Projects/XkyMD.md'])
    await expect(source.read('/Demo/Welcome.md')).rejects.toThrow()
    expect((await new DemoSource('').list()).changes.length).toBeGreaterThan(5)
  })

  it('lists folders to choose from, without hidden ones', async () => {
    const source = new DemoSource()
    expect((await source.listFolders('')).map((f) => f.path)).toEqual(['/Demo'])
    expect((await source.listFolders('/Demo')).map((f) => f.name)).toEqual(['Daily', 'MediaFiles', 'People', 'Projects'])
  })
})

describe('theme', () => {
  it('follows the device until the user chooses', () => {
    expect(loadTheme()).toBe('auto')
    saveTheme('dark')
    applyTheme(loadTheme())
    expect(document.documentElement.dataset.theme).toBe('dark')
  })
})

describe('properties', () => {
  it('show in full only where there is room, until the user chooses', () => {
    window.innerWidth = 375
    expect(loadPropertiesOpen()).toBe(false)
    window.innerWidth = 1300
    expect(loadPropertiesOpen()).toBe(true)
    savePropertiesOpen(false)
    expect(loadPropertiesOpen()).toBe(false)
    window.innerWidth = 375
    savePropertiesOpen(true)
    expect(loadPropertiesOpen()).toBe(true)
  })
})

describe('fold settings', async () => {
  const { isLongNote, loadFoldMode, loadFolds, saveFoldMode, saveFolds } = await import('./settings')

  it('opens only long notes folded by default', () => {
    expect(loadFoldMode()).toBe('long')
    saveFoldMode('always')
    expect(loadFoldMode()).toBe('always')
    expect(isLongNote('a\n'.repeat(150))).toBe(true)
    expect(isLongNote('a\n'.repeat(149))).toBe(false)
  })

  it('remembers open sections per note, keeping only recent notes', () => {
    expect(loadFolds('/pkm/a.md')).toBeNull()
    saveFolds('/pkm/a.md', ['x'])
    expect(loadFolds('/pkm/a.md')).toEqual(['x'])
    for (let i = 0; i < 300; i++) saveFolds(`/pkm/n${i}.md`, [])
    expect(loadFolds('/pkm/a.md')).toBeNull()
    expect(loadFolds('/pkm/n299.md')).toEqual([])
  })
})
