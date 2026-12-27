// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { clipCode, copyCode, foldSections, openIds, openTo, restoreOpen, showLevel } from './fold'

function note(html: string): HTMLElement {
  const div = document.createElement('div')
  div.innerHTML = html
  return div
}

const SAMPLE = `
<p>intro</p>
<h1 id="a">A</h1><p>a text</p>
<h2 id="a1">A1</h2><p>a1 text</p>
<h3 id="a1x">A1x</h3><p>deep</p>
<h2 id="a2">A2</h2>
<h1 id="b">B</h1><p>b text</p>
<h1 id="c">C</h1>`

function summaries(root: HTMLElement): string[] {
  return [...root.querySelectorAll('details.fold')].map(
    (d) => `${(d as HTMLElement).dataset.depth}:${d.querySelector('summary')?.textContent}`,
  )
}

describe('foldSections', () => {
  it('nests sections by heading and leaves empty headings alone', () => {
    const root = note(SAMPLE)
    expect(foldSections(root)).toBe(3)
    expect(summaries(root)).toEqual(['1:A', '2:A1', '3:A1x', '1:B'])
    expect(root.firstElementChild?.textContent).toBe('intro')
    // A2 and C have nothing under them.
    expect(root.querySelector('#a2')?.parentElement?.className).toBe('fold-body')
    expect(root.querySelector('#c')?.parentElement).toBe(root)
  })

  it('shows a chosen depth, and opens the way to a heading', () => {
    const root = note(SAMPLE)
    foldSections(root)
    showLevel(root, 1)
    expect(openIds(root)).toEqual([])
    showLevel(root, 2)
    expect(openIds(root)).toEqual(['a', 'b'])
    showLevel(root, 1)
    // Going to a heading opens the sections above it and its own.
    openTo(root.querySelector('#a1x')!)
    expect(openIds(root)).toEqual(['a', 'a1', 'a1x'])
    showLevel(root, 1)
    openTo(root.querySelector('#a2')!)
    expect(openIds(root)).toEqual(['a'])
    showLevel(root, Infinity)
    expect(openIds(root)).toEqual(['a', 'a1', 'a1x', 'b'])
  })

  it('restores remembered sections', () => {
    const root = note(SAMPLE)
    foldSections(root)
    restoreOpen(root, ['b', 'a1'])
    expect(openIds(root)).toEqual(['a1', 'b'])
  })
})

describe('copyCode', () => {
  it('copies the whole block, also when it is shortened, and says when it cannot', async () => {
    const root = document.createElement('div')
    const code = Array.from({ length: 40 }, (_, i) => `line ${i}`).join('\n')
    root.innerHTML = `<pre><code>${code}\n</code></pre>`
    clipCode(root)
    copyCode(root)
    const copied: string[] = []
    const clipboard = { writeText: async (text: string) => void copied.push(text) }
    Object.defineProperty(navigator, 'clipboard', { value: clipboard, configurable: true })
    const button = root.querySelector<HTMLButtonElement>('.code-copy')!
    button.click()
    await Promise.resolve()
    await Promise.resolve()
    expect(copied).toEqual([code])
    expect(button.title).toBe('Copied')
    clipboard.writeText = () => Promise.reject(new Error('denied'))
    button.click()
    await new Promise((r) => setTimeout(r))
    expect(button.title).toBe('Could not copy')
  })
})

describe('clipCode', () => {
  it('clips long code blocks and lets the reader expand them', () => {
    const long = Array.from({ length: 40 }, (_, i) => `line ${i}`).join('\n')
    const root = note(`<pre><code>${long}\n</code></pre><pre><code>short\n</code></pre>`)
    clipCode(root)
    const [pre, short] = root.querySelectorAll('pre')
    const button = root.querySelector<HTMLButtonElement>('.code-more')!
    expect(pre.classList.contains('clipped')).toBe(true)
    expect(short.classList.contains('clipped')).toBe(false)
    expect(button.textContent).toBe('Show 25 more lines')
    button.click()
    expect(pre.classList.contains('clipped')).toBe(false)
    expect(button.textContent).toBe('Show less')
  })
})
