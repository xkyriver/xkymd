// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { DemoSource } from '../demo/source'
import { VaultIndex } from '../vault/index'
import { enhance, sanitize } from './dom'
import { noteHref, render, slug, splitFrontMatter } from './render'

async function demo() {
  const source = new DemoSource()
  const { changes } = await source.list()
  return new VaultIndex(source.root, changes)
}

async function show(src: string, from = '/Demo/Welcome.md'): Promise<HTMLElement> {
  const index = await demo()
  const div = document.createElement('div')
  div.innerHTML = sanitize(render(src, { from, index }).html)
  enhance(div)
  return div
}

describe('front matter', () => {
  it('turns flat YAML into properties and drops empty ones', () => {
    const { body, properties } = splitFrontMatter('---\ntype: Task\ntitle:\ntags: [a, "b"]\nlist:\n  - x\n  - y\n---\n# Hi\n')
    expect(properties).toEqual([['type', 'Task'], ['tags', 'a, b'], ['list', 'x, y']])
    expect(body).toBe('# Hi\n')
  })

  it('leaves notes without front matter alone', () => {
    expect(splitFrontMatter('# Hi\n---\n').body).toBe('# Hi\n---\n')
  })
})

describe('render', () => {
  it('links wikilinks to notes, with alias and heading', async () => {
    const el = await show('[[Projects/XkyMD|the project]] and [[XkyMD#Decisions]]')
    const [a, b] = el.querySelectorAll('a')
    expect(a.textContent).toBe('the project')
    expect(a.getAttribute('href')).toBe(noteHref('/Demo/Projects/XkyMD.md'))
    expect(b.textContent).toBe('XkyMD › Decisions')
    expect(b.getAttribute('href')).toBe(noteHref('/Demo/Projects/XkyMD.md', 'Decisions'))
  })

  it('hides %%comments%%, in a line and over several', async () => {
    const el = await show('Before %%secret%% after\n\n%% secret %%\n\ntext\n%%\n# secret\n\n- secret\n%%\nend\n\n- item %%secret%%\n\n%%secret%% tail')
    expect(el.textContent).not.toMatch(/secret|%%/)
    expect(el.querySelector('h1')).toBeNull()
    expect([...el.querySelectorAll('p, li')].map((p) => p.textContent!.trim())).toEqual(['Before  after', 'text', 'end', 'item', 'tail'])
  })

  it('keeps %% in code, and one that is never closed', async () => {
    const el = await show('`a%%b%%c`\n\n```sh\n%% x %%\n```\n\n%% open\n\nnext')
    expect(el.querySelector('code')!.textContent).toBe('a%%b%%c')
    expect(el.querySelector('pre')!.textContent).toContain('%% x %%')
    expect(el.textContent).toContain('%% open')
    expect(el.textContent).toContain('next')
  })

  it('marks links to missing notes', async () => {
    const a = (await show('[[Missing note]]')).querySelector('a')!
    expect(a.classList.contains('unresolved')).toBe(true)
    expect(a.hasAttribute('href')).toBe(false)
  })

  it('turns image embeds and relative images into Dropbox paths', async () => {
    const el = await show('![[diagram.svg|240]]\n\n![x](MediaFiles/diagram.svg)\n\n![web](https://example.com/a.png)')
    const imgs = [...el.querySelectorAll('img')]
    expect(imgs[0].dataset.path).toBe('/Demo/MediaFiles/diagram.svg')
    expect(imgs[0].getAttribute('width')).toBe('240')
    expect(imgs[1].dataset.path).toBe('/Demo/MediaFiles/diagram.svg')
    expect(imgs[1].hasAttribute('src')).toBe(false)
    expect(imgs[2].getAttribute('src')).toBe('https://example.com/a.png')
  })

  it('resolves escaped pipes inside tables', async () => {
    const a = (await show('| a |\n| - |\n| [[Sam Rivera\\|owner]] |')).querySelector('td a')!
    expect(a.textContent).toBe('owner')
    expect(a.getAttribute('href')).toBe(noteHref('/Demo/People/Sam Rivera.md'))
  })

  it('renders tags, but not numbers or headings markers', async () => {
    const el = await show('# #meet daily\n\nA #tag/nested and #1 and a#b')
    expect([...el.querySelectorAll('.tag')].map((t) => t.textContent)).toEqual(['#meet', '#tag/nested'])
    expect(el.querySelector('p .tag')?.getAttribute('href')).toBe('#/search?q=%23tag%2Fnested')
    expect((await show('[see #this](https://example.com)')).querySelectorAll('a')).toHaveLength(1)
    expect(el.querySelector('h1')?.id).toBe('meet-daily')
  })

  it('gives repeated headings distinct ids', async () => {
    const index = await demo()
    const { headings } = render('## A b\n\n## A b\n', { from: '/Demo/Welcome.md', index })
    expect(headings.map((h) => h.id)).toEqual(['a-b', 'a-b-1'])
    expect(slug('Ação #1: já!')).toBe('ação-1-já')
  })

  it('opens external links in a new tab', async () => {
    const a = (await show('https://xkyriver.com')).querySelector('a')!
    expect(a.getAttribute('target')).toBe('_blank')
    expect(a.getAttribute('rel')).toContain('noopener')
  })

  it('highlights code', async () => {
    const el = await show('```bash\necho hi\n```')
    expect(el.querySelector('code.language-bash .hljs-built_in')?.textContent).toBe('echo')
  })

  it('removes scripts and event handlers from raw HTML', async () => {
    const el = await show('<script>alert(1)</script><img src="x" onerror="alert(2)"><a href="javascript:alert(3)">x</a><style>body{}</style>')
    expect(el.innerHTML).not.toMatch(/script|onerror|javascript:|<style/)
  })

  it('turns callouts and task items into their own elements', async () => {
    const el = await show('> [!warning]- Careful\n> Body text\n\n- [x] done\n- [ ] todo')
    const bq = el.querySelector('blockquote')!
    expect(bq.className).toBe('callout callout-warning folded')
    expect(bq.querySelector('.callout-title')?.textContent).toBe('Careful')
    expect(bq.textContent).toContain('Body text')
    expect(bq.textContent).not.toContain('[!warning]')
    const boxes = [...el.querySelectorAll<HTMLInputElement>('li input[type=checkbox]')]
    expect(boxes.map((b) => b.checked)).toEqual([true, false])
    expect(el.querySelector('li')?.textContent).toBe('done')
  })
})
