import {
  basename,
  decodeRef,
  dirname,
  fold,
  isInside,
  isMarkdown,
  join,
  localDropboxPath,
  lower,
  stripExtension,
} from './paths'

export interface Entry {
  kind: 'file' | 'folder'
  /** Path as Dropbox shows it. */
  path: string
  name: string
  rev?: string
  size?: number
  modified?: string
}

/** One change from a Dropbox listing: an entry that exists, or a path that was deleted. */
export type Change = Entry | { kind: 'deleted'; path: string }

const VAULT_MARKER = '.obsidian'

/**
 * Every file and folder under the root, kept from a recursive Dropbox listing
 * and its deltas. Hidden entries (a path segment starting with '.') are left
 * out; a '.obsidian' folder only marks its parent as an Obsidian vault.
 */
export class VaultIndex {
  readonly root: string
  private byKey = new Map<string, Entry>()
  private byName = new Map<string, Entry[]>()
  private vaults = new Set<string>()
  private childCache = new Map<string, Entry[]>()
  private noteDirs: Set<string> | null = null

  constructor(root: string, entries: Iterable<Change> = []) {
    this.root = root
    this.apply(entries)
  }

  get size(): number {
    return this.byKey.size
  }

  entries(): IterableIterator<Entry> {
    return this.byKey.values()
  }

  apply(changes: Iterable<Change>): void {
    for (const change of changes) {
      if (!isInside(change.path, this.root) || lower(change.path) === lower(this.root)) continue
      const rel = change.path.slice(this.root.length)
      const hidden = rel.split('/').some((part) => part.startsWith('.'))
      if (change.kind === 'deleted') {
        this.remove(change.path)
      } else if (basename(change.path) === VAULT_MARKER && change.kind === 'folder') {
        this.vaults.add(lower(dirname(change.path)))
      } else if (!hidden) {
        this.put(change)
      }
    }
    this.childCache.clear()
    this.noteDirs = null
  }

  /**
   * Adds an entry or replaces the one at its path. Dropbox can report a folder
   * it already listed without listing its contents again, so a folder keeps
   * what is inside it; only a file taking a folder's place removes that.
   */
  private put(entry: Entry): void {
    const key = lower(entry.path)
    const old = this.byKey.get(key)
    if (old?.kind === 'file') this.forget(key, old)
    else if (old && entry.kind === 'file') this.remove(entry.path)
    this.byKey.set(key, entry)
    if (entry.kind === 'file') {
      const name = lower(entry.name)
      const list = this.byName.get(name)
      if (list) list.push(entry)
      else this.byName.set(name, [entry])
    }
  }

  /** Removes one entry, not what is inside it. */
  private forget(key: string, entry: Entry): void {
    this.byKey.delete(key)
    if (entry.kind !== 'file') return
    const name = lower(entry.name)
    const list = this.byName.get(name)?.filter((e) => e !== entry)
    if (list?.length) this.byName.set(name, list)
    else this.byName.delete(name)
  }

  /** Removes a path and, if it is a folder, everything inside it. */
  private remove(path: string): void {
    const key = lower(path)
    const old = this.byKey.get(key)
    if (old?.kind === 'file') {
      // Nothing inside a file: skip the search through every path.
      this.forget(key, old)
      return
    }
    this.vaults.delete(key)
    if (basename(key) === VAULT_MARKER) this.vaults.delete(dirname(key))
    for (const [k, entry] of [...this.byKey]) {
      if (k === key || k.startsWith(key + '/')) this.forget(k, entry)
    }
    for (const v of [...this.vaults]) if (v.startsWith(key + '/')) this.vaults.delete(v)
  }

  get(path: string): Entry | undefined {
    return this.byKey.get(lower(path))
  }

  /** Folders first, then files, in natural order ("note 2" before "note 10"). */
  children(dir: string): Entry[] {
    const key = lower(dir)
    let list = this.childCache.get(key)
    if (!list) {
      list = []
      for (const [k, e] of this.byKey) if (dirname(k) === key) list.push(e)
      list.sort(
        (a, b) =>
          (a.kind === 'folder' ? 0 : 1) - (b.kind === 'folder' ? 0 : 1) ||
          a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }),
      )
      this.childCache.set(key, list)
    }
    return list
  }

  /** True when the folder holds a Markdown note somewhere below it. */
  hasNotes(dir: string): boolean {
    if (!this.noteDirs) {
      this.noteDirs = new Set()
      for (const [key, e] of this.byKey) {
        if (e.kind !== 'file' || !isMarkdown(e.name)) continue
        for (let d = dirname(key); d && !this.noteDirs.has(d); d = dirname(d)) this.noteDirs.add(d)
      }
    }
    return this.noteDirs.has(lower(dir))
  }

  /** Vault folders, lower case, for caching; restore them with vaultMarkers(). */
  vaultFolders(): string[] {
    return [...this.vaults]
  }

  isVault(dir: string): boolean {
    return this.vaults.has(lower(dir))
  }

  /** The innermost Obsidian vault holding `path`, or the root if there is none. */
  vaultOf(path: string): string {
    let dir = dirname(path)
    while (isInside(dir, this.root) && dir !== '') {
      if (this.vaults.has(lower(dir))) return this.get(dir)?.path ?? dir
      if (lower(dir) === lower(this.root)) break
      dir = dirname(dir)
    }
    return this.root
  }

  /**
   * Resolves an Obsidian [[link]] target (without #heading or |alias) the way
   * Obsidian does: a bare name matches a file with that name anywhere in the
   * vault, preferring the linking note's folder, then the shortest path; a
   * name with a folder in it matches the end of a path.
   */
  resolveWikilink(target: string, from: string): Entry | undefined {
    let ref = target.trim().replace(/\\/g, '')
    if (!ref) return undefined
    if (!this.hasName(basename(ref))) ref += '.md'
    const vault = this.vaultOf(from)
    const candidates = this.byName.get(lower(basename(ref))) ?? []
    const suffix = ref.includes('/') ? '/' + lower(ref.replace(/^\/+/, '')) : null
    const matching = candidates.filter((e) => !suffix || lower(e.path).endsWith(suffix))
    const inVault = matching.filter((e) => isInside(e.path, vault))
    return pickBest(inVault.length ? inVault : matching, dirname(from))
  }

  private hasName(name: string): boolean {
    return this.byName.has(lower(name))
  }

  /**
   * Resolves the target of a Markdown link or image. Tries, in order: a
   * path on this computer's synced Dropbox folder, a path relative to the
   * note, one relative to the vault, then a bare file name.
   */
  resolveLink(href: string, from: string): Entry | undefined {
    const ref = decodeRef(href)
    const local = localDropboxPath(ref)
    if (local !== null) return isInside(local, this.root) ? this.get(local) : undefined
    // Links Obsidian itself wrote when something was pasted: app://obsidian.md/Note
    // for a note, app://<id>/<absolute path on some computer>?<time> for a file.
    const app = /^app:\/\/obsidian\.md\/([^#?]+)/i.exec(ref)
    if (app) return app[1].startsWith('index.html') ? undefined : this.resolveWikilink(stripMd(app[1]), from)
    const absolute = /^(?:file|app):\/\/[^/]*(\/[^?#]*)/i.exec(ref)
    if (absolute) return this.bySuffix(absolute[1])
    const tries = [join(dirname(from), ref, this.root), join(this.vaultOf(from), ref)]
    for (const path of tries) {
      if (path !== null && isInside(path, this.root)) {
        const entry = this.get(path)
        if (entry) return entry
      }
    }
    return this.resolveWikilink(stripMd(ref), from)
  }

  /**
   * Finds an absolute path from another computer by its tail: for
   * /home/me/PKM/IT/x.png, tries /me/PKM/IT/x.png, /PKM/IT/x.png and so on.
   */
  private bySuffix(path: string): Entry | undefined {
    const parts = path.split('/').filter(Boolean)
    for (let i = 0; i < parts.length - 1; i++) {
      const entry = this.get('/' + parts.slice(i).join('/'))
      if (entry) return entry
    }
    return undefined
  }

  /** Markdown notes whose path matches every word of `query`, best first. */
  searchNames(query: string, limit = 50): Entry[] {
    const words = fold(query).split(/\s+/).filter(Boolean)
    if (!words.length) return []
    const hits: { entry: Entry; score: number }[] = []
    for (const entry of this.byKey.values()) {
      if (entry.kind !== 'file' || !isMarkdown(entry.name)) continue
      const name = fold(stripExtension(entry.name))
      const path = fold(entry.path.slice(this.root.length))
      if (!words.every((w) => path.includes(w))) continue
      let score = 0
      for (const w of words) {
        if (name === w) score += 8
        else if (name.startsWith(w)) score += 4
        else if (name.includes(w)) score += 2
      }
      hits.push({ entry, score })
    }
    hits.sort(
      (a, b) =>
        b.score - a.score ||
        depth(a.entry.path) - depth(b.entry.path) ||
        a.entry.path.localeCompare(b.entry.path),
    )
    return hits.slice(0, limit).map((h) => h.entry)
  }
}

/** Changes that mark `folders` as vaults again when an index is rebuilt from a cache. */
export function vaultMarkers(folders: string[]): Change[] {
  return folders.map((dir) => ({ kind: 'folder', path: `${dir}/${VAULT_MARKER}`, name: VAULT_MARKER }))
}

function depth(path: string): number {
  return path.split('/').length
}

function stripMd(ref: string): string {
  return isMarkdown(ref) ? stripExtension(ref) : ref
}

function pickBest(list: Entry[], fromDir: string): Entry | undefined {
  if (list.length <= 1) return list[0]
  const here = lower(fromDir)
  return [...list].sort(
    (a, b) =>
      (lower(dirname(a.path)) === here ? 0 : 1) - (lower(dirname(b.path)) === here ? 0 : 1) ||
      depth(a.path) - depth(b.path) ||
      a.path.localeCompare(b.path),
  )[0]
}
