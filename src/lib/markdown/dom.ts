import DOMPurify from 'dompurify'

/**
 * Strips anything that could run code or restyle the app from rendered
 * notes. Notes are the user's own, but they can hold HTML pasted from
 * anywhere, and the page holds a Dropbox token.
 */
export function sanitize(html: string, win: Window & typeof globalThis = window): string {
  return DOMPurify(win).sanitize(html, {
    FORBID_TAGS: ['style', 'form', 'input', 'button', 'textarea', 'select', 'iframe', 'object', 'embed'],
    ADD_ATTR: ['target'],
  })
}

/** Obsidian extras that are easier on the DOM than in markdown-it: callouts and task boxes. */
export function enhance(root: HTMLElement): void {
  for (const bq of root.querySelectorAll('blockquote')) callout(bq)
  for (const li of root.querySelectorAll('li')) task(li)
}

const CALLOUT = /^\[!([\w-]+)\]([+-]?)[ \t]*([^\n]*)/

function callout(bq: HTMLQuoteElement): void {
  const p = bq.firstElementChild
  const first = p?.firstChild
  if (!p || p.tagName !== 'P' || !first || first.nodeType !== Node.TEXT_NODE) return
  const text = first as Text
  const m = CALLOUT.exec(text.data)
  if (!m) return
  const type = m[1].toLowerCase()
  text.data = text.data.slice(m[0].length).replace(/^\n/, '')
  if (!text.data) {
    const next = text.nextSibling
    text.remove()
    if (next?.nodeName === 'BR') next.remove()
  }
  if (!p.textContent?.trim() && !p.querySelector('img')) p.remove()

  const doc = bq.ownerDocument
  const title = doc.createElement('div')
  title.className = 'callout-title'
  title.textContent = m[3] || type.charAt(0).toUpperCase() + type.slice(1)
  bq.prepend(title)
  bq.classList.add('callout', `callout-${type}`)
  if (m[2] === '-') bq.classList.add('folded')
  if (m[2]) {
    title.classList.add('foldable')
    title.addEventListener('click', () => bq.classList.toggle('folded'))
  }
}

const TASK = /^\[([ xX/-])\][ \t]+/

function task(li: HTMLLIElement): void {
  const holder = li.firstElementChild?.tagName === 'P' && !li.firstChild?.textContent?.trim() ? li.firstElementChild : li
  let first = holder.firstChild
  while (first && first.nodeType === Node.TEXT_NODE && !(first as Text).data.trim()) first = first.nextSibling
  if (!first || first.nodeType !== Node.TEXT_NODE) return
  const text = first as Text
  const m = TASK.exec(text.data.replace(/^\s+/, ''))
  if (!m) return
  text.data = text.data.replace(/^\s+/, '').slice(m[0].length)
  const box = li.ownerDocument.createElement('input')
  box.type = 'checkbox'
  box.disabled = true
  box.checked = m[1] !== ' '
  holder.insertBefore(box, text)
  li.classList.add('task')
  if (box.checked) li.classList.add('done')
  li.parentElement?.classList.add('tasks')
}
