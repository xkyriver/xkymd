// Embedded notes: ![[Note]], ![[Note#Heading]] and ![[Note#^block]] show the
// note, or that part of it, in place of the link that render() leaves.

import type { VaultIndex } from '../vault/index'
import { lower } from '../vault/paths'
import { enhance, sanitize } from './dom'
import { render, slug } from './render'

/** An embed inside an embed inside an embed; deeper ones stay links. */
const MAX_DEPTH = 3

const HEADING = /^H([1-6])$/

export interface EmbedOptions {
  /** Path of the note that holds the embeds. */
  from: string
  index: VaultIndex
  read: (path: string) => Promise<string>
  /** Called with each embedded note once it is on the page. */
  shown?: (el: HTMLElement) => void
  /** False once the page moved on: what still arrives is dropped. */
  active?: () => boolean
}

/**
 * Replaces the note embeds in `root`. One that cannot be shown (missing part,
 * failed download, a note that embeds itself) stays a link to the note.
 */
export async function expandEmbeds(root: HTMLElement, options: EmbedOptions): Promise<void> {
  const reads = new Map<string, Promise<string>>()
  const read = (path: string) => {
    const key = lower(path)
    let text = reads.get(key)
    if (!text) reads.set(key, (text = options.read(path)))
    return text
  }
  await expand(root, { ...options, read }, [keyOf(options.from, '')])
}

/** What an embed shows: a note may embed one of its own sections, but nothing may hold itself. */
function keyOf(path: string, ref: string): string {
  return lower(path) + '#' + slug(ref.split('#').pop()!)
}

async function expand(root: HTMLElement, options: EmbedOptions, chain: string[]): Promise<void> {
  if (chain.length > MAX_DEPTH) return
  const links = [...root.querySelectorAll<HTMLAnchorElement>('a.embed[data-embed]')]
  await Promise.all(links.map((link) => expandOne(link, options, chain)))
}

async function expandOne(link: HTMLAnchorElement, options: EmbedOptions, chain: string[]): Promise<void> {
  const path = link.dataset.embed!
  const ref = link.dataset.part ?? ''
  const key = keyOf(path, ref)
  // A heading is a fold button and an outline entry: keep the link there.
  if (chain.includes(key) || link.closest('h1, h2, h3, h4, h5, h6')) return
  let nodes: Node[] | null
  try {
    const text = await options.read(path)
    if (options.active?.() === false) return
    const note = rendered(link.ownerDocument, text, path, options.index)
    nodes = part(note, ref)
  } catch (e) {
    console.error(e)
    return
  }
  if (!nodes) return

  const doc = link.ownerDocument
  const box = doc.createElement('div')
  box.className = 'embed-note'
  const body = doc.createElement('div')
  body.className = 'embed-body'
  body.append(...nodes)
  // The page's own headings keep their ids: links and the outline use them.
  for (const el of body.querySelectorAll('[id]')) el.removeAttribute('id')

  // Alone in its paragraph, as embeds usually are, the embed takes its place.
  const p = link.parentElement
  const alone = p?.tagName === 'P' && [...p.childNodes].every((n) => n === link || (n.nodeName === '#text' && !n.textContent?.trim()))
  if (alone) p.replaceWith(box)
  else link.replaceWith(box)
  link.classList.remove('embed')
  link.classList.add('embed-title')
  box.append(link, body)
  options.shown?.(body)
  await expand(body, options, [...chain, key])
}

function rendered(doc: Document, text: string, from: string, index: VaultIndex): HTMLElement {
  const div = doc.createElement('div')
  div.innerHTML = sanitize(render(text, { from, index }).html)
  enhance(div)
  return div
}

/** The part of a rendered note an embed asks for: all of it, a heading's section, or a ^block. */
function part(note: HTMLElement, ref: string): Node[] | null {
  if (!ref) return [...note.childNodes]
  if (ref.startsWith('^')) return block(note, ref)
  // [[Note#Chapter#Section]] names the path to a heading: the last one counts.
  const id = slug(ref.split('#').pop()!)
  const heading = [...note.querySelectorAll('h1, h2, h3, h4, h5, h6')].find((h) => h.id === id)
  if (!heading) return null
  const level = levelOf(heading)!
  const nodes: Node[] = [heading]
  for (let n = heading.nextSibling; n; n = n.nextSibling) {
    const l = levelOf(n)
    if (l !== null && l <= level) break
    nodes.push(n)
  }
  return nodes
}

function levelOf(node: Node): number | null {
  const m = HEADING.exec(node.nodeName)
  return m ? Number(m[1]) : null
}

/** The paragraph or list item that ends with ^id; alone on its line, ^id names the block before it. */
function block(note: HTMLElement, ref: string): Node[] | null {
  for (const text of textNodes(note)) {
    const data = text.data.trimEnd()
    if (data !== ref && !data.endsWith(' ' + ref) && !data.endsWith('\n' + ref)) continue
    const el = text.parentElement?.closest('p, li')
    if (!el || !note.contains(el)) continue
    text.data = data.slice(0, -ref.length).trimEnd()
    if (el.textContent?.trim() || el.querySelector('img')) {
      if (el.tagName !== 'LI') return [el]
      const list = note.ownerDocument.createElement('ul')
      list.append(el)
      return [list]
    }
    return el.previousElementSibling ? [el.previousElementSibling] : null
  }
  return null
}

function textNodes(root: HTMLElement): Text[] {
  const walker = root.ownerDocument.createTreeWalker(root, 4 /* NodeFilter.SHOW_TEXT */)
  const found: Text[] = []
  while (walker.nextNode()) found.push(walker.currentNode as Text)
  return found
}
