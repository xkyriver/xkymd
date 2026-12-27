import type { Change, Entry } from '../vault/index'
import { SourceError, type Account, type Listing, type Source } from '../source'
import { basename, dirname, fold, isInside, isMarkdown, lower } from '../vault/paths'
import { DEMO_FILES, DEMO_ROOT } from './vault'
import { t } from '../i18n/index.svelte'

/**
 * A small Obsidian vault built into the app, for trying it without a
 * Dropbox app key (open /?demo) and for tests.
 */
export class DemoSource implements Source {
  readonly kind = 'demo'
  readonly root: string
  private readonly files: Record<string, string>

  constructor(root = DEMO_ROOT, files: Record<string, string> = DEMO_FILES) {
    this.root = root
    this.files = files
  }

  async list(): Promise<Listing> {
    const folders = new Set<string>()
    const changes: Change[] = []
    for (const path of Object.keys(this.files)) {
      if (!isInside(path, this.root)) continue
      for (let dir = dirname(path); dir.length > this.root.length; dir = dirname(dir)) folders.add(dir)
      changes.push({
        kind: 'file',
        path,
        name: basename(path),
        rev: '1',
        size: this.files[path].length,
        modified: '2026-12-08T10:00:00Z',
      })
    }
    for (const dir of folders) changes.unshift({ kind: 'folder', path: dir, name: basename(dir) })
    return { changes, cursor: 'demo', reset: true }
  }

  private find(path: string): string {
    const key = Object.keys(this.files).find((p) => lower(p) === lower(path))
    if (!isInside(path, this.root)) throw new SourceError('not-found', t('XkyMD only opens files inside {root}.', { root: this.root || '/' }))
    if (key === undefined) throw new SourceError('not-found', t('That file is no longer in Dropbox.'))
    return key
  }

  async read(path: string): Promise<Blob> {
    const key = this.find(path)
    const type = key.endsWith('.svg') ? 'image/svg+xml' : 'text/plain'
    return new Blob([this.files[key]], { type })
  }

  async link(path: string): Promise<string> {
    return URL.createObjectURL(await this.read(path))
  }

  async listFolders(path: string): Promise<Entry[]> {
    const names = new Set<string>()
    for (const file of Object.keys(this.files)) {
      if (!isInside(file, path) || lower(file) === lower(path)) continue
      const rest = file.slice(path.length + 1).split('/')
      if (rest.length > 1 && !rest[0].startsWith('.')) names.add(rest[0])
    }
    return [...names].sort().map((name) => ({ kind: 'folder' as const, path: `${path}/${name}`, name }))
  }

  async searchContent(query: string): Promise<Entry[]> {
    const words = fold(query.replace(/(^|\s)#/g, '$1')).split(/\s+/)
    return Object.entries(this.files)
      .filter(([path, text]) => isInside(path, this.root) && isMarkdown(path) && words.every((w) => fold(text).includes(w)))
      .map(([path]) => ({ kind: 'file' as const, path, name: basename(path) }))
  }

  async account(): Promise<Account> {
    return { name: t('Demo vault'), email: t('built into XkyMD') }
  }

  async signOut(): Promise<void> {}
}
