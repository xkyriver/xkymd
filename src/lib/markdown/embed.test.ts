// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { VaultIndex, type Entry } from '../vault/index'
import { enhance, sanitize } from './dom'
import { expandEmbeds } from './embed'
import { render } from './render'

const FILES: Record<string, string> = {
  '/N/Guide.md': '---\ntype: Guide\n---\n# Guide\n\nIntro.\n\n## Setup\n\nSet up.\n\n### Detail\n\nMore.\n\n## Usage\n\nUse it.',
  '/N/Blocks.md': 'First. ^one\n\n- item a\n- item b ^two\n\n> quoted\n\n^three',
  '/N/Loop.md': 'Loop text.\n\n![[Loop]]\n\n![[Home]]',
  '/N/Home.md': '## Notes\n\nMine.\n\n![[Home#Notes]]',
  '/N/A.md': 'in A\n\n![[B]]',
  '/N/B.md': 'in B\n\n![[C]]',
  '/N/C.md': 'in C\n\n![[D]]',
  '/N/D.md': 'in D',
  '/N/Evil.md': 'before <img src="x" onerror="alert(1)"><script>alert(1)</script> after',
  '/N/Sub/Pic.md': '![](here.png)\n\n[[#Setup]]\n\n# Setup',
  '/N/Sub/here.png': '',
}
const entry = (path: string): Entry => ({ kind: 'file', path, name: path.split('/').pop()! })

async function show(src: string, more: Partial<Parameters<typeof expandEmbeds>[1]> = {}) {
  const from = '/N/Home.md'
  const index = new VaultIndex('/N', Object.keys(FILES).map(entry))
  const el = document.createElement('div')
  el.innerHTML = sanitize(render(src, { from, index }).html)
  enhance(el)
  const read = vi.fn(async (path: string) => FILES[path])
  await expandEmbeds(el, { from, index, read, ...more })
  return { el, read }
}

describe('embedded notes', () => {
  afterEach(() => vi.restoreAllMocks())

  it('shows a whole note, without its front matter, in place of the paragraph', async () => {
    const { el } = await show('![[Guide]]')
    const box = el.firstElementChild!
    expect(box.className).toBe('embed-note')
    expect(box.querySelector('.embed-title')?.getAttribute('href')).toContain('Guide.md')
    expect(box.textContent).toContain('Use it.')
    expect(box.textContent).not.toContain('type:')
  })

  it('shows one section, up to the next heading of its level', async () => {
    for (const ref of ['Guide#Setup', 'Guide#Guide#Setup']) {
      const text = (await show(`![[${ref}]]`)).el.querySelector('.embed-body')!.textContent!
      expect(text).toContain('Set up.')
      expect(text).toContain('More.')
      expect(text).not.toContain('Intro.')
      expect(text).not.toContain('Use it.')
    }
  })

  it('shows one block, without its ^id', async () => {
    const block = async (id: string) => (await show(`![[Blocks#^${id}]]`)).el.querySelector('.embed-body')!.textContent!.trim()
    expect(await block('one')).toBe('First.')
    expect(await block('two')).toBe('item b')
    expect(await block('three')).toBe('quoted')
  })

  it('keeps a link for what it cannot show', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect((await show('![[Guide#Nope]]')).el.querySelector('a.embed')).not.toBeNull()
    const failed = await show('![[Guide]]', { read: () => Promise.reject(new Error('offline')) })
    expect(failed.el.querySelector('a.embed')).not.toBeNull()
  })

  it('stops at a note that embeds itself or the page, and at three levels', async () => {
    const loop = await show('![[Loop]]')
    expect(loop.el.querySelectorAll('.embed-note')).toHaveLength(1)
    expect(loop.el.querySelectorAll('.embed-body a.embed')).toHaveLength(2)
    const deep = (await show('![[A]]')).el
    expect(deep.textContent).toContain('in C')
    expect(deep.textContent).not.toContain('in D')
  })

  it('shows a section of the same note, once', async () => {
    const { el } = await show('![[Home#Notes]]')
    expect(el.querySelectorAll('.embed-note')).toHaveLength(1)
    expect(el.textContent).toContain('Mine.')
    expect(el.querySelectorAll('.embed-body a.embed')).toHaveLength(1)
  })

  it('cleans the embedded HTML', async () => {
    const { el } = await show('![[Evil]]')
    expect(el.querySelector('.embed-body')?.textContent).toContain('before')
    expect(el.querySelector('script, [onerror]')).toBeNull()
  })

  it('resolves links from the embedded note and leaves the page its heading ids', async () => {
    const { el } = await show('# Setup\n\n![[Pic]]')
    expect(el.querySelector<HTMLElement>('.embed-body img')?.dataset.path).toBe('/N/Sub/here.png')
    expect(el.querySelector('.embed-body a')?.getAttribute('href')).toContain('Pic.md')
    expect(el.querySelectorAll('#setup')).toHaveLength(1)
  })

  it('reads a note once and drops it when the page moved on', async () => {
    const { read } = await show('![[Guide#Setup]]\n\n![[Guide#Usage]]')
    expect(read).toHaveBeenCalledTimes(1)
    const gone = await show('![[Guide]]', { active: () => false })
    expect(gone.el.querySelector('.embed-note')).toBeNull()
  })
})
