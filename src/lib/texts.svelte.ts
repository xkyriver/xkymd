// The text of every note, kept in this browser to search inside notes without
// Dropbox, whose Basic plan only searches file names. Off until the user turns
// it on, and emptied when they turn it off, change folder or sign out.

import { run, TEXTS } from './cache'
import { needles } from './find'
import { splitFrontMatter } from './markdown/render'
import { noteProblem } from './report'
import { SourceError } from './source'
import type { Entry, VaultIndex } from './vault/index'
import { fold, isMarkdown, lower } from './vault/paths'

const SETTING = 'xkymd.texts'
/** Fewer than DropboxSource allows, so that opening a note does not wait for these. */
const AT_ONCE = 8
const RETRY_AFTER = 1000
/** Bigger notes are not searched. */
const MAX_NOTE = 5 * 1024 * 1024
/** Dropbox is refusing, not just one file: leave the rest for the next sync. */
const MAX_FAILURES = 5

export interface KeptText {
  /** Lower case path. */
  path: string
  text: string
  rev?: string
}

export interface TextStore {
  all(prefix: string): Promise<KeptText[]>
  get(key: string): Promise<KeptText | undefined>
  put(key: string, note: KeptText): Promise<void>
  delete(key: string): Promise<void>
  clear(): Promise<void>
}

/** The store in IndexedDB. */
const browserStore: TextStore = {
  all: (prefix) => run(TEXTS, 'readonly', (s) => s.getAll(IDBKeyRange.bound(`${prefix}|`, `${prefix}|\uffff`)) as IDBRequest<KeptText[]>),
  get: (key) => run(TEXTS, 'readonly', (s) => s.get(key) as IDBRequest<KeptText | undefined>),
  put: async (key, note) => void (await run(TEXTS, 'readwrite', (s) => s.put(note, key))),
  delete: (key) => run(TEXTS, 'readwrite', (s) => s.delete(key)),
  clear: () => run(TEXTS, 'readwrite', (s) => s.clear()),
}

type Read = (path: string) => Promise<Blob>

export class NoteTexts {
  on = $state(localStorage.getItem(SETTING) === 'on')
  /** Notes are being downloaded. */
  busy = $state(false)
  done = $state(0)
  total = $state(0)
  /** Changes when there is more to find, so that searches run again. */
  revision = $state(0)
  private readonly store: TextStore
  private prefix = ''
  /** What is searched, by lower case path. The texts as written stay in the store. */
  private notes = new Map<string, { folded: string; rev?: string }>()
  private loading: Promise<void> | null = null
  /** Another one starts when the user turns this off: what was under way is dropped. */
  private round = 0
  private next: [VaultIndex, Read] | null = null

  constructor(store: TextStore = browserStore) {
    this.store = store
  }

  /** Whose notes these are: the account and the folder. */
  open(prefix: string): void {
    this.prefix = prefix
  }

  async setOn(on: boolean): Promise<void> {
    this.on = on
    if (on) localStorage.setItem(SETTING, 'on')
    else localStorage.removeItem(SETTING)
    if (!on) await this.clear()
  }

  async clear(): Promise<void> {
    this.round++
    this.notes.clear()
    this.loading = null
    this.next = null
    this.done = this.total = 0
    this.revision++
    await this.store.clear().catch(() => {})
  }

  /** Another tab may have turned it off, or signed out. */
  private current(round: number): boolean {
    return this.on && round === this.round && localStorage.getItem(SETTING) === 'on'
  }

  private key(path: string): string {
    return `${this.prefix}|${path}`
  }

  private load(): Promise<void> {
    return (this.loading ??= this.loadAll(this.round))
  }

  private async loadAll(round: number): Promise<void> {
    const all = await this.store.all(this.prefix).catch(() => [])
    for (const [i, note] of all.entries()) {
      if (!this.current(round)) return
      this.notes.set(note.path, { folded: fold(note.text), rev: note.rev })
      // Let the page answer meanwhile.
      if (i % 100 === 99) await new Promise((r) => setTimeout(r))
    }
    this.revision++
  }

  /** Downloads what is new or changed in the index, and forgets what is gone. */
  async update(index: VaultIndex, read: Read): Promise<void> {
    if (!this.on) return
    if (this.busy) {
      this.next = [index, read]
      return
    }
    this.busy = true
    try {
      // One tab at a time; the next finds the work done.
      const work = () => this.download(index, read, this.round)
      await (navigator.locks ? navigator.locks.request('xkymd-texts', work) : work())
    } catch (e) {
      console.error(e)
      noteProblem(e)
    } finally {
      this.busy = false
      this.revision++
    }
    const next = this.next
    this.next = null
    if (next) await this.update(...next)
  }

  private async download(index: VaultIndex, read: Read, round: number): Promise<void> {
    if (!this.current(round)) return
    await this.load()
    const wanted = [...index.entries()].filter((e) => e.kind === 'file' && isMarkdown(e.name) && (e.size ?? 0) <= MAX_NOTE)
    const paths = new Set(wanted.map((e) => lower(e.path)))
    for (const path of [...this.notes.keys()]) {
      if (paths.has(path)) continue
      if (!this.current(round)) return
      this.notes.delete(path)
      await this.store.delete(this.key(path))
    }
    const isKept = (e: Entry) => !!e.rev && this.notes.get(lower(e.path))?.rev === e.rev
    // The latest first: they are the likeliest to be searched for.
    const missing = wanted.filter((e) => !isKept(e)).sort((a, b) => (b.modified ?? '').localeCompare(a.modified ?? ''))
    this.total = wanted.length
    this.done = wanted.length - missing.length

    let failures = 0
    const worker = async () => {
      for (let e = missing.shift(); e && failures < MAX_FAILURES; e = missing.shift()) {
        const path = lower(e.path)
        try {
          let note = await this.store.get(this.key(path))
          if (!note || note.rev !== e.rev) {
            if (!this.current(round)) return
            note = { path, text: await (await read(e.path)).text(), rev: e.rev }
            if (!this.current(round)) return
            await this.store.put(this.key(path), note)
          }
          if (!this.current(round)) return
          this.notes.set(path, { folded: fold(note.text), rev: note.rev })
          this.done++
          failures = 0
        } catch (error) {
          const kind = error instanceof SourceError ? error.kind : 'other'
          if (kind === 'not-found') continue
          if (kind === 'signed-out') failures = MAX_FAILURES
          failures++
          // One refused download looks like a lost connection: try it again.
          if (kind === 'offline') missing.push(e)
          else console.warn(error)
          if (failures < MAX_FAILURES) await new Promise((r) => setTimeout(r, RETRY_AFTER))
        }
      }
    }
    await Promise.all(Array.from({ length: AT_ONCE }, worker))
  }

  /** A kept note as written, whatever its revision. */
  async read(path: string): Promise<KeptText | undefined> {
    if (!this.on) return undefined
    return this.store.get(this.key(lower(path))).catch(() => undefined)
  }

  /** Notes with every word of the query, or with the tag, best first. */
  async search(query: string, index: VaultIndex): Promise<Entry[]> {
    await this.load()
    const [[whole], words] = needles(query)
    if (!whole) return []
    const tag = /^#\S+$/.test(whole) ? whole.slice(1) : ''
    const found: { entry: Entry; score: number }[] = []
    for (const [path, { folded }] of this.notes) {
      let score = 0
      if (tag) score = hasTag(folded, tag) ? 1 : 0
      else if (folded.includes(whole)) score = 1000 + count(folded, whole)
      else if (words.length && words.every((w) => folded.includes(w))) score = Math.min(...words.map((w) => count(folded, w)))
      const entry = score ? index.get(path) : undefined
      if (entry) found.push({ entry, score })
    }
    return found
      .sort((a, b) => b.score - a.score || (b.entry.modified ?? '').localeCompare(a.entry.modified ?? ''))
      .map((f) => f.entry)
  }

  async excerpt(path: string, query: string): Promise<string> {
    const note = await this.read(path)
    return note ? excerpt(note.text, query) : ''
  }
}

/** Times a text appears; past 20, more do not make a note a better answer. */
function count(text: string, needle: string): number {
  let n = 0
  for (let i = text.indexOf(needle); i >= 0 && n < 20; i = text.indexOf(needle, i + needle.length)) n++
  return n
}

/** True when a note (folded) has the tag, or one nested in it, in its text or properties. */
export function hasTag(folded: string, tag: string): boolean {
  if (!folded.includes(tag)) return false
  const { body, properties } = splitFrontMatter(folded)
  const tags = properties.filter(([key]) => key === 'tags' || key === 'tag').flatMap(([, value]) => tagsOf(value))
  // Code has its own uses for "#".
  const text = body.replace(/^([ \t]*)(```|~~~)[\s\S]*?^[ \t]*\2/gm, '').replace(/`[^`\n]*`/g, '')
  for (const m of text.matchAll(/(?<=^|[\s(])#([\p{L}\p{N}_/-]+)/gu)) tags.push('#' + m[1])
  return tags.some((t) => t === `#${tag}` || t.startsWith(`#${tag}/`))
}

/** The tags in the value of a "tags" property, each with its "#". */
export function tagsOf(value: string): string[] {
  return [...new Set(value.split(/[,\s]+/).filter(Boolean).map((v) => '#' + v.replace(/^#/, '')))]
}

const EXCERPT = 160

/** The line of a note where the query is, cut around it. */
export function excerpt(text: string, query: string): string {
  const lines = text.split('\n')
  for (const words of needles(query)) {
    const line = lines.find((l) => {
      const folded = fold(l)
      return words.some((w) => folded.includes(w))
    })
    if (line === undefined) continue
    // Without the marks of headings, lists and quotes.
    const clean = line.replace(/^[\s>]*(?:(?:#{1,6}|[-*+]|\d+\.)\s+)?/, '').replace(/\s+/g, ' ').trim()
    const folded = fold(clean)
    const at = Math.min(...words.map((w) => folded.indexOf(w)).filter((i) => i >= 0), clean.length)
    const from = clean.length <= EXCERPT ? 0 : Math.max(0, Math.min(at - 50, clean.length - EXCERPT))
    return (from ? '…' : '') + clean.slice(from, from + EXCERPT) + (from + EXCERPT < clean.length ? '…' : '')
  }
  return ''
}
