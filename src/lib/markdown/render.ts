import MarkdownIt from 'markdown-it'
import type { Env as MdEnv, StateBlock, StateCore, StateInline, Token } from 'markdown-it'
import mark from 'markdown-it-mark'
import { highlight } from './highlight'
import { decodeRef, isImage, isMarkdown } from '../vault/paths'
import type { Entry, VaultIndex } from '../vault/index'
import { t } from '../i18n/index.svelte'

export interface Heading {
  level: number
  text: string
  id: string
}

export interface Rendered {
  /** Unsanitized HTML: always pass it through sanitize() before showing it. */
  html: string
  headings: Heading[]
  properties: [string, string][]
}

/** What the renderer needs to turn links into app links. */
export interface LinkContext {
  /** Path of the note being rendered. */
  from: string
  index: VaultIndex
}

interface Env extends MdEnv {
  ctx: LinkContext
  headings: Heading[]
}

/** Hash route that opens a note, optionally at a heading or where the text searched for is. */
export function noteHref(path: string, heading?: string, query?: string): string {
  const params = new URLSearchParams({ p: path })
  if (heading) params.set('h', slug(heading))
  if (query) params.set('q', query)
  return '#/view?' + params.toString()
}

export function searchHref(query: string): string {
  return '#/search?' + new URLSearchParams({ q: query }).toString()
}

/** Heading anchor: lower case, spaces to dashes, letters, digits, '-' and '_' only. */
export function slug(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^\p{L}\p{N}_-]/gu, '')
}

/** Splits YAML front matter off a note. Only flat key: value pairs and simple lists are shown. */
export function splitFrontMatter(src: string): { body: string; properties: [string, string][] } {
  const m = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(src)
  if (!m) return { body: src, properties: [] }
  const properties: [string, string][] = []
  let current: [string, string] | null = null
  for (const line of m[1].split(/\r?\n/)) {
    const item = /^\s+-\s+(.*)$/.exec(line)
    if (item && current) {
      current[1] = current[1] ? `${current[1]}, ${unquote(item[1])}` : unquote(item[1])
      continue
    }
    const kv = /^([^\s:#][^:]*):\s*(.*)$/.exec(line)
    if (!kv) continue
    const value = kv[2].trim()
    const list = /^\[(.*)\]$/.exec(value)
    current = [kv[1].trim(), list ? list[1].split(',').map((v) => unquote(v.trim())).filter(Boolean).join(', ') : unquote(value)]
    properties.push(current)
  }
  return { body: src.slice(m[0].length), properties: properties.filter(([, v]) => v !== '') }
}

function unquote(v: string): string {
  return v.replace(/^(['"])(.*)\1$/, '$2')
}

const md = new MarkdownIt({
  html: true,
  linkify: true,
  // Obsidian shows a single line break as a break unless "strict line breaks" is on.
  breaks: true,
  highlight,
})
md.use(mark)
md.inline.ruler.before('link', 'wikilink', wikilinkRule)
md.inline.ruler.before('emphasis', 'tag', tagRule)
md.core.ruler.push('heading_ids', headingIds)
md.block.ruler.before('fence', 'comment', commentBlock, { alt: ['paragraph', 'blockquote', 'list'] })
md.inline.ruler.before('emphasis', 'comment', commentRule)

md.renderer.rules.wikilink = (tokens, i, _o, env) => renderWikilink(tokens[i], (env as Env).ctx)
md.renderer.rules.tag = (tokens, i) => {
  const tag = '#' + tokens[i].content
  const text = md.utils.escapeHtml(tag)
  // Inside a link, the link wins.
  return tokens[i].meta?.inLink ? `<span class="tag">${text}</span>` : `<a class="tag" href="${md.utils.escapeHtml(searchHref(tag))}">${text}</a>`
}

const defaultLinkOpen = md.renderer.rules.link_open ?? ((t, i, o, _e, s) => s.renderToken(t, i, o))
md.renderer.rules.link_open = (tokens, i, options, mdEnv, self) => {
  const env = mdEnv as Env
  const token = tokens[i]
  const href = String(token.attrGet('href') ?? '')
  if (isExternal(href)) {
    token.attrSet('target', '_blank')
    token.attrSet('rel', 'noopener noreferrer')
    token.attrJoin('class', 'external')
  } else if (href.startsWith('#')) {
    token.attrSet('href', noteHref(env.ctx.from, decodeRef(href.slice(1))))
  } else {
    const [path, hash] = splitHash(href)
    const entry = env.ctx.index.resolveLink(path, env.ctx.from)
    pointAt(token, entry, hash)
  }
  return defaultLinkOpen(tokens, i, options, env, self)
}

const defaultImage = md.renderer.rules.image!
md.renderer.rules.image = (tokens, i, options, mdEnv, self) => {
  const env = mdEnv as Env
  const token = tokens[i]
  const src = String(token.attrGet('src') ?? '')
  if (!isExternal(src) && !src.startsWith('data:')) {
    const entry = env.ctx.index.resolveLink(src, env.ctx.from)
    token.attrs = (token.attrs ?? []).filter(([name]) => name !== 'src')
    if (entry) token.attrSet('data-path', entry.path)
    else token.attrJoin('class', 'missing')
  }
  return defaultImage(tokens, i, options, env, self)
}

export function render(src: string, ctx: LinkContext): Rendered {
  const { body, properties } = splitFrontMatter(src)
  const env: Env = { ctx, headings: [] }
  const html = md.render(body, env)
  return { html, headings: env.headings, properties }
}

function isExternal(href: string): boolean {
  return /^[a-z][a-z0-9+.-]*:/i.test(href) && !/^(file|app):/i.test(href)
}

function splitHash(href: string): [string, string] {
  const i = href.indexOf('#')
  return i < 0 ? [href, ''] : [href.slice(0, i), decodeRef(href.slice(i + 1))]
}

/** Makes a link open a note in the app, hand a file to the browser, or show as missing. */
function pointAt(token: Token, entry: Entry | undefined, heading: string): void {
  if (!entry || entry.kind === 'folder') {
    token.attrs = (token.attrs ?? []).filter(([name]) => name !== 'href')
    token.attrJoin('class', 'internal unresolved')
    token.attrSet('title', t('Not found in Dropbox'))
  } else if (isMarkdown(entry.path)) {
    token.attrSet('href', noteHref(entry.path, heading))
    token.attrJoin('class', 'internal')
  } else {
    token.attrSet('href', '#')
    token.attrSet('data-file', entry.path)
    token.attrJoin('class', 'internal file')
  }
}

// [[target#heading|alias]] and ![[embed]]

function wikilinkRule(state: StateInline, silent: boolean): boolean {
  const start = state.pos
  const embed = state.src.charCodeAt(start) === 0x21 /* ! */
  const open = embed ? start + 1 : start
  if (!state.src.startsWith('[[', open)) return false
  const close = state.src.indexOf(']]', open + 2)
  if (close < 0) return false
  const inner = state.src.slice(open + 2, close)
  if (!inner.trim() || inner.includes('\n') || inner.includes('[[')) return false
  if (!silent) {
    const token = state.push('wikilink', '', 0)
    token.content = inner.replace(/\\\|/g, '|')
    token.meta = { embed }
  }
  state.pos = close + 2
  return true
}

function renderWikilink(token: Token, ctx: LinkContext): string {
  const esc = md.utils.escapeHtml
  const raw = token.content
  const bar = raw.indexOf('|')
  const ref = bar < 0 ? raw : raw.slice(0, bar)
  const alias = bar < 0 ? '' : raw.slice(bar + 1).trim()
  const hashAt = ref.indexOf('#')
  const target = (hashAt < 0 ? ref : ref.slice(0, hashAt)).trim()
  const heading = hashAt < 0 ? '' : ref.slice(hashAt + 1).replace(/^\^/, '').trim()

  if (!target) {
    // [[#Heading]]: a heading in this note.
    return `<a class="internal" href="${esc(noteHref(ctx.from, heading))}">${esc(alias || heading)}</a>`
  }
  const entry = ctx.index.resolveWikilink(target, ctx.from)
  const label = alias && !(token.meta?.embed && /^\d+(x\d+)?$/.test(alias)) ? alias : heading ? `${target} › ${heading}` : target

  if (token.meta?.embed && entry && isImage(entry.path)) {
    const size = /^(\d+)(?:x(\d+))?$/.exec(alias)
    const width = size ? ` width="${size[1]}"` : ''
    const height = size?.[2] ? ` height="${size[2]}"` : ''
    return `<img data-path="${esc(entry.path)}" alt="${esc(target)}"${width}${height}>`
  }
  if (!entry) {
    const cls = token.meta?.embed ? 'internal unresolved embed' : 'internal unresolved'
    return `<a class="${cls}" title="${esc(t('Not found in Dropbox'))}">${esc(label)}</a>`
  }
  const href = isMarkdown(entry.path) ? noteHref(entry.path, heading) : '#'
  const file = isMarkdown(entry.path) ? '' : ` data-file="${esc(entry.path)}"`
  const cls = (token.meta?.embed ? 'internal embed' : 'internal') + (file ? ' file' : '')
  // expandEmbeds() puts the note, or the part after '#', in place of this link.
  const part = hashAt < 0 ? '' : ref.slice(hashAt + 1).trim()
  const embed = token.meta?.embed && !file ? ` data-embed="${esc(entry.path)}" data-part="${esc(part)}"` : ''
  return `<a class="${cls}" href="${esc(href)}"${file}${embed}>${esc(label)}</a>`
}

// %%comments%%, which Obsidian hides: inside a line, or a block of lines that
// starts and ends with %%. One that is never closed stays visible.

function commentRule(state: StateInline): boolean {
  if (!state.src.startsWith('%%', state.pos)) return false
  const close = state.src.indexOf('%%', state.pos + 2)
  if (close < 0) return false
  state.pos = close + 2
  return true
}

function commentBlock(state: StateBlock, start: number, end: number, silent: boolean): boolean {
  if (state.sCount[start] - state.blkIndent >= 4) return false
  let from = state.bMarks[start] + state.tShift[start]
  if (!state.src.startsWith('%%', from)) return false
  from += 2
  for (let line = start; line < end; line++) {
    const eol = state.eMarks[line]
    const close = state.src.slice(from, eol).indexOf('%%')
    if (close >= 0) {
      // Text after the comment is a paragraph, where commentRule applies.
      if (state.src.slice(from + close + 2, eol).trim()) return false
      if (!silent) state.line = line + 1
      return true
    }
    if (line + 1 < end) from = state.bMarks[line + 1]
  }
  return false
}

// #tags: a '#' at the start or after a space, followed by letters, digits, _ - /,
// with at least one character that is not a digit (so "#1" stays text).

const TAG = /^#([\p{L}\p{N}_/-]+)/u

function tagRule(state: StateInline, silent: boolean): boolean {
  const pos = state.pos
  if (state.src.charCodeAt(pos) !== 0x23 /* # */) return false
  const prev = pos > 0 ? state.src[pos - 1] : ' '
  if (!/[\s(]/.test(prev)) return false
  const m = TAG.exec(state.src.slice(pos))
  if (!m || /^[\d/_-]+$/.test(m[1])) return false
  if (!silent) {
    const token = state.push('tag', '', 0)
    token.content = m[1]
    token.meta = { inLink: state.linkLevel > 0 }
  }
  state.pos += m[0].length
  return true
}

// Heading ids, so the table of contents and [[Note#Heading]] links can scroll to them.

function headingIds(state: StateCore): void {
  const env = state.env as unknown as Env
  const seen = new Map<string, number>()
  const tokens = state.tokens
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].type !== 'heading_open') continue
    const inline = tokens[i + 1]
    const text = (inline.children ?? [])
      .map((c) => (c.type === 'tag' ? '#' + c.content : c.type === 'wikilink' ? wikilinkText(c.content) : c.content))
      .join('')
      .trim()
    const base = slug(text) || 'section'
    const n = seen.get(base) ?? 0
    seen.set(base, n + 1)
    const id = n ? `${base}-${n}` : base
    tokens[i].attrSet('id', id)
    env.headings.push({ level: Number(tokens[i].tag.slice(1)), text, id })
  }
}

function wikilinkText(content: string): string {
  const bar = content.indexOf('|')
  return bar < 0 ? content : content.slice(bar + 1)
}
