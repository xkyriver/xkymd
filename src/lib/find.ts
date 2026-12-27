// Finding what the user searched for in a note or a name, whatever the case
// and accents, to highlight it.

import { fold } from './vault/paths'

/** Name of the highlight in markdown.css. */
const HIGHLIGHT = 'found'

/** What to look for, folded, best first: the whole query, else its words. */
export function needles(query: string): string[][] {
  const whole = fold(query.trim())
  const words = whole
    .split(/\s+/)
    .map((w) => w.replace(/^[#"]+|"$/g, ''))
    .filter((w) => w.length > 1)
  return [whole ? [whole] : [], words]
}

/** Where any of `words` (already folded) is in `text`, in order and without overlaps. */
function hits(text: string, words: string[]): [number, number][] {
  let folded = ''
  // Position in `text` of each folded character: accents may take none, or more than one.
  const at: number[] = []
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i) < 128 ? text[i].toLowerCase() : fold(text[i])
    folded += c
    for (let n = 0; n < c.length; n++) at.push(i)
  }
  at.push(text.length)
  const found: [number, number][] = []
  for (const word of words)
    for (let i = folded.indexOf(word); i >= 0; i = folded.indexOf(word, i + word.length)) found.push([at[i], at[i + word.length]])
  found.sort((a, b) => a[0] - b[0] || b[1] - a[1])
  let end = 0
  return found.filter(([from, to]) => {
    if (from < end) return false
    end = to
    return true
  })
}

/** Splits a name into the parts that match the query and those that do not. */
export function pieces(text: string, query: string): { text: string; hit: boolean }[] {
  const found = needles(query).map((words) => hits(text, words)).find((h) => h.length) ?? []
  const out: { text: string; hit: boolean }[] = []
  let done = 0
  for (const [from, to] of found) {
    if (from > done) out.push({ text: text.slice(done, from), hit: false })
    out.push({ text: text.slice(from, to), hit: true })
    done = to
  }
  if (done < text.length) out.push({ text: text.slice(done), hit: false })
  return out
}

/** Every place of a note where the query shows, else where its words do. */
export function findIn(root: HTMLElement, query: string): Range[] {
  const doc = root.ownerDocument
  const texts: Text[] = []
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) if (!walker.currentNode.parentElement?.closest('button')) texts.push(walker.currentNode as Text)
  for (const words of needles(query)) {
    const ranges = texts.flatMap((node) =>
      hits(node.data, words).map(([from, to]) => {
        const range = doc.createRange()
        range.setStart(node, from)
        range.setEnd(node, to)
        return range
      }),
    )
    if (ranges.length) return ranges
  }
  return []
}

/** Marks the ranges without touching the note. Browsers that cannot do it show no marks. */
export function mark(ranges: Range[]): void {
  if (typeof Highlight === 'undefined') return
  if (ranges.length) CSS.highlights.set(HIGHLIGHT, new Highlight(...ranges))
  else CSS.highlights.delete(HIGHLIGHT)
}
