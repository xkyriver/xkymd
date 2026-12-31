import type { Change, Entry } from '../vault/index'
import { SourceError, type Account, type Listing, type Source } from '../source'
import { isInside, normalize } from '../vault/paths'
import { Session, SignedOut } from './auth'
import { t } from '../i18n/index.svelte'

const API = 'https://api.dropboxapi.com/2/'
const CONTENT = 'https://content.dropboxapi.com/2/'

interface Metadata {
  '.tag': 'file' | 'folder' | 'deleted'
  name: string
  path_display: string
  path_lower: string
  rev?: string
  size?: number
  server_modified?: string
}

/**
 * Dropbox refuses more than about 12 downloads at once, in a way that looks
 * like a lost connection.
 */
const DOWNLOADS = 10

/**
 * The Dropbox-API-Arg header must be ASCII: anything else goes as \uXXXX,
 * or paths with accents ("Reuniões.md") fail.
 */
export function headerArg(args: unknown): string {
  return JSON.stringify(args).replace(/[\u007f-￿]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'))
}

export function toChange(m: Metadata): Change {
  if (m['.tag'] === 'deleted') return { kind: 'deleted', path: m.path_display ?? m.path_lower }
  const entry: Entry = { kind: m['.tag'], path: m.path_display, name: m.name }
  if (m['.tag'] === 'file') {
    entry.rev = m.rev
    entry.size = m.size
    entry.modified = m.server_modified
  }
  return entry
}

export class DropboxSource implements Source {
  readonly kind = 'dropbox'
  readonly root: string
  private readonly session: Session
  private downloading = 0
  private readonly waiting: (() => void)[] = []

  constructor(session: Session, root: string) {
    this.session = session
    this.root = root
  }

  private async call(url: string, init: (token: string) => RequestInit): Promise<Response> {
    let refreshed = false
    for (let attempt = 0; ; attempt++) {
      let res: Response
      try {
        res = await fetch(url, init(await this.session.accessToken(refreshed)))
      } catch (e) {
        if (e instanceof SignedOut) throw new SourceError('signed-out', t('Sign in to Dropbox again.'))
        throw new SourceError('offline', t('Could not reach Dropbox. Check your connection.'))
      }
      if (res.ok) return res
      if (res.status === 401 && !refreshed) {
        refreshed = true
        continue
      }
      if (res.status === 401) throw new SourceError('signed-out', t('Sign in to Dropbox again.'))
      if ((res.status === 429 || res.status >= 500) && attempt < 3) {
        const wait = Number(res.headers.get('Retry-After')) || 2 ** attempt
        await new Promise((r) => setTimeout(r, wait * 1000))
        continue
      }
      const text = await res.text()
      if (res.status === 409 && /not_found/.test(text)) throw new SourceError('not-found', t('That file is no longer in Dropbox.'))
      if (res.status === 409 && /reset/.test(text)) throw new SourceError('reset', 'Listing cursor expired.')
      console.error(`Dropbox answered ${res.status}: ${text.slice(0, 200)}`)
      throw new SourceError('other', t('Dropbox could not do this. Try again in a moment and, if it keeps happening, report the problem.'), res.status)
    }
  }

  private async rpc<T>(endpoint: string, args: unknown): Promise<T> {
    const res = await this.call(API + endpoint, (token) => ({
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
    }))
    return res.json() as Promise<T>
  }

  async list(cursor?: string): Promise<Listing> {
    type Page = { entries: Metadata[]; cursor: string; has_more: boolean }
    let reset = !cursor
    let page: Page
    if (cursor) {
      try {
        page = await this.rpc<Page>('files/list_folder/continue', { cursor })
      } catch (e) {
        if (!(e instanceof SourceError && e.kind === 'reset')) throw e
        reset = true
        page = await this.firstPage()
      }
    } else {
      page = await this.firstPage()
    }
    const changes = page.entries.map(toChange)
    while (page.has_more) {
      page = await this.rpc<Page>('files/list_folder/continue', { cursor: page.cursor })
      changes.push(...page.entries.map(toChange))
    }
    return { changes, cursor: page.cursor, reset }
  }

  private async firstPage() {
    try {
      return await this.rpc<{ entries: Metadata[]; cursor: string; has_more: boolean }>('files/list_folder', {
        path: this.root,
        recursive: true,
        include_deleted: false,
        include_non_downloadable_files: false,
        limit: 2000,
      })
    } catch (e) {
      if (e instanceof SourceError && e.kind === 'not-found')
        throw new SourceError('not-found', t('There is no folder {root} in this Dropbox.', { root: this.root }))
      throw e
    }
  }

  async listFolders(path: string): Promise<Entry[]> {
    type Page = { entries: Metadata[]; cursor: string; has_more: boolean }
    let page = await this.rpc<Page>('files/list_folder', { path: normalize(path) ?? '', recursive: false, limit: 2000 })
    const folders = page.entries.filter((m) => m['.tag'] === 'folder')
    while (page.has_more) {
      page = await this.rpc<Page>('files/list_folder/continue', { cursor: page.cursor })
      folders.push(...page.entries.filter((m) => m['.tag'] === 'folder'))
    }
    return folders
      .map((m) => toChange(m) as Entry)
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }))
  }

  /**
   * The fixed root: the token could read the whole Dropbox, so every file
   * request is checked here, whatever asked for it (a link in a note, an
   * address typed by hand, a bug elsewhere in the app).
   */
  private inside(path: string): string {
    const p = normalize(path)
    if (p === null || !isInside(p, this.root))
      throw new SourceError('not-found', t('XkyMD only opens files inside {root}.', { root: this.root || '/' }))
    return p
  }

  async read(path: string): Promise<Blob> {
    const p = this.inside(path)
    if (this.downloading >= DOWNLOADS) await new Promise<void>((go) => this.waiting.push(go))
    else this.downloading++
    try {
      const res = await this.call(CONTENT + 'files/download', (token) => ({
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Dropbox-API-Arg': headerArg({ path: p }) },
      }))
      return await res.blob()
    } finally {
      // The next one takes this place.
      const next = this.waiting.shift()
      if (next) next()
      else this.downloading--
    }
  }

  async link(path: string): Promise<string> {
    const body = await this.rpc<{ link: string }>('files/get_temporary_link', { path: this.inside(path) })
    return body.link
  }

  async searchContent(query: string): Promise<Entry[]> {
    type Match = { metadata: { '.tag': string; metadata: Metadata } }
    const body = await this.rpc<{ matches: Match[] }>('files/search_v2', {
      // Dropbox searches words, not Obsidian's tags.
      query: query.replace(/(^|\s)#/g, '$1'),
      options: { path: this.root, max_results: 50, file_status: 'active', filename_only: false, file_extensions: ['md'] },
    })
    return body.matches
      .filter((m) => m.metadata['.tag'] === 'metadata' && m.metadata.metadata['.tag'] === 'file')
      .map((m) => toChange(m.metadata.metadata) as Entry)
  }

  async account(): Promise<Account> {
    const body = await this.rpc<{ name: { display_name: string }; email: string }>('users/get_current_account', null)
    return { name: body.name.display_name, email: body.email }
  }

  signOut(): Promise<void> {
    return this.session.signOut()
  }
}
