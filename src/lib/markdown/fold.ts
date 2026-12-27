// Folding long notes by heading, like Obsidian.
//
// Each heading at the top of the note, with everything up to the next
// heading of the same or a higher level, becomes a <details> section, and
// so on inside it for deeper headings. <details> keeps the browser's own
// find-in-page working: Chrome opens a folded section that holds a match.

import { t } from '../i18n/index.svelte'

const HEADING = /^H[1-6]$/

/**
 * Wraps the note's headings in nested <details>. A heading with nothing
 * under it stays a plain heading: there is nothing to fold.
 * Returns the deepest nesting, which is how many levels the toolbar offers.
 */
export function foldSections(root: HTMLElement): number {
  return wrap(root, [...root.children] as HTMLElement[], 1)
}

function wrap(parent: HTMLElement, nodes: HTMLElement[], depth: number): number {
  let deepest = 0
  let i = 0
  while (i < nodes.length) {
    const node = nodes[i]
    if (!HEADING.test(node.tagName)) {
      i++
      continue
    }
    const level = Number(node.tagName[1])
    let end = i + 1
    while (end < nodes.length && !(HEADING.test(nodes[end].tagName) && Number(nodes[end].tagName[1]) <= level)) end++
    const body = nodes.slice(i + 1, end)
    if (body.length) {
      const doc = parent.ownerDocument
      const details = doc.createElement('details')
      details.className = 'fold'
      details.dataset.depth = String(depth)
      details.open = true
      const summary = doc.createElement('summary')
      const content = doc.createElement('div')
      content.className = 'fold-body'
      node.before(details)
      summary.append(node)
      content.append(...body)
      details.append(summary, content)
      deepest = Math.max(deepest, depth, wrap(content, body, depth + 1))
    }
    i = end
  }
  return deepest
}

function sections(root: HTMLElement): HTMLDetailsElement[] {
  return [...root.querySelectorAll<HTMLDetailsElement>('details.fold')]
}

/** Shows headings down to `level` sections deep: 1 = only the top headings, Infinity = everything. */
export function showLevel(root: HTMLElement, level: number): void {
  for (const d of sections(root)) d.open = Number(d.dataset.depth) < level
}

/** Opens every section that holds `el` (a heading's own section too), so it can be seen and scrolled to. */
export function openTo(el: Element): void {
  for (let d = el.closest('details'); d; d = d.parentElement?.closest('details') ?? null) d.open = true
}

/** Ids of the headings whose sections are open, to remember a note's state. */
export function openIds(root: HTMLElement): string[] {
  return sections(root)
    .filter((d) => d.open)
    .map((d) => d.querySelector(':scope > summary > [id]')?.id ?? '')
    .filter(Boolean)
}

export function restoreOpen(root: HTMLElement, ids: string[]): void {
  const open = new Set(ids)
  for (const d of sections(root)) d.open = open.has(d.querySelector(':scope > summary > [id]')?.id ?? '')
}

/** Gives each code block a button that copies all of it, also what is folded away. */
export function copyCode(root: HTMLElement): void {
  for (const pre of root.querySelectorAll('pre')) {
    const box = root.ownerDocument.createElement('div')
    box.className = 'code-block'
    const button = root.ownerDocument.createElement('button')
    button.className = 'code-copy'
    button.type = 'button'
    const label = (text: string) => {
      button.title = text
      button.setAttribute('aria-label', text)
    }
    label(t('Copy code'))
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText((pre.textContent ?? '').replace(/\n$/, ''))
        button.classList.add('copied')
        label(t('Copied'))
      } catch {
        label(t('Could not copy'))
      }
      setTimeout(() => {
        button.classList.remove('copied')
        label(t('Copy code'))
      }, 2000)
    })
    pre.replaceWith(box)
    box.append(pre, button)
  }
}

const CLIP_LINES = 25
const SHOWN_LINES = 15

/** Long code blocks show their first lines and a button for the rest. */
export function clipCode(root: HTMLElement): void {
  for (const pre of root.querySelectorAll('pre')) {
    const lines = (pre.textContent ?? '').replace(/\n$/, '').split('\n').length
    if (lines <= CLIP_LINES) continue
    pre.classList.add('clipped')
    const button = root.ownerDocument.createElement('button')
    button.className = 'code-more'
    button.type = 'button'
    const label = () =>
      (button.textContent = pre.classList.contains('clipped') ? t('Show {n} more lines', { n: lines - SHOWN_LINES }) : t('Show less'))
    label()
    button.addEventListener('click', () => {
      pre.classList.toggle('clipped')
      label()
      if (pre.classList.contains('clipped')) pre.scrollIntoView({ block: 'nearest' })
    })
    pre.after(button)
  }
}
