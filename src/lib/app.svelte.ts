import { clearListings, loadListing, saveListing } from './cache'
import { DemoSource } from './demo/source'
import { DEMO_ROOT } from './demo/vault'
import { DropboxSource } from './dropbox/api'
import { finishSignIn, loadTokens, Session, startSignIn } from './dropbox/auth'
import { clearKept, keptFiles, loadKeepOffline, readKept, saveKeepOffline, type ReadFile } from './offline'
import { applyTheme, forgetFolds, loadFoldMode, loadRoot, loadTheme, saveFoldMode, saveRoot, saveTheme, type FoldMode, type Theme } from './settings'
import { t } from './i18n/index.svelte'
import { noteProblem } from './report'
import { SourceError, type Account, type Source } from './source'
import { NoteTexts } from './texts.svelte'
import { VaultIndex, vaultMarkers } from './vault/index'
import { lower } from './vault/paths'

const APP_KEY = import.meta.env.VITE_DROPBOX_APP_KEY ?? ''
const DEMO = new URLSearchParams(location.search).has('demo')
const RECENT_KEY = DEMO ? 'xkymd.recent.demo' : 'xkymd.recent'

type Status = 'starting' | 'no-app-key' | 'signed-out' | 'choose-root' | 'loading' | 'ready' | 'error'

/** App-wide state: where notes come from, the vault index, and the signed-in account. */
class AppState {
  status = $state<Status>('starting')
  error = $state('')
  /** Changes whenever the index does, so views that read it re-run. */
  revision = $state(0)
  syncing = $state(false)
  account = $state<Account | null>(null)
  recent = $state<string[]>(loadRecent())
  /** When notes open folded. */
  foldMode = $state<FoldMode>(loadFoldMode())
  theme = $state<Theme>(loadTheme())
  /** Whether notes the user opens are kept in this browser, to read offline. */
  keepOffline = $state(loadKeepOffline())
  /** Dropbox did not answer last time: what shows may be old. */
  offline = $state(false)
  /** When Dropbox last said what changed. */
  checked = $state<Date | null>(null)
  /** The text of every note, to search it in this browser. */
  readonly texts = new NoteTexts()
  index: VaultIndex | null = null
  source: Source | null = null
  /** Set while the user picks a folder although one is already chosen, so they can cancel. */
  hasRoot = $state(false)
  private cursor = ''
  private cacheKey = ''
  private accountId = ''

  get root(): string {
    return this.source?.root ?? ''
  }

  get demo(): boolean {
    return this.source?.kind === 'demo'
  }

  async start(): Promise<void> {
    try {
      if (DEMO) {
        this.accountId = 'demo'
        this.hasRoot = true
        await this.open(new DemoSource(loadRoot('demo') ?? DEMO_ROOT), '')
        return
      }
      if (!APP_KEY) {
        this.status = 'no-app-key'
        return
      }
      const tokens = (await finishSignIn(APP_KEY)) ?? loadTokens()
      if (!tokens) {
        this.status = 'signed-out'
        return
      }
      this.accountId = tokens.accountId
      const root = loadRoot(tokens.accountId)
      const source = new DropboxSource(new Session(APP_KEY, tokens), root ?? '')
      if (root === null) {
        // First visit with this account: ask what the app may open.
        this.source = source
        this.loadAccount()
        this.status = 'choose-root'
        return
      }
      this.hasRoot = true
      await this.open(source, `dropbox:${tokens.accountId}:${root}`)
    } catch (e) {
      this.fail(e)
    }
  }

  signIn(): Promise<void> {
    return startSignIn(APP_KEY)
  }

  /** Shows the folder choice again; the app keeps running behind it until the user saves. */
  changeRoot(): void {
    this.error = ''
    this.status = 'choose-root'
  }

  cancelChangeRoot(): void {
    this.status = 'ready'
  }

  /** Saves the user's choice ('' = whole Dropbox) and starts again with it. */
  async chooseRoot(root: string): Promise<void> {
    saveRoot(this.accountId, root)
    await clearListings()
    await clearKept()
    await this.texts.clear()
    location.replace(this.demo ? '/app/?demo' : '/app/')
  }

  setFoldMode(mode: FoldMode): void {
    this.foldMode = mode
    saveFoldMode(mode)
  }

  setTheme(theme: Theme): void {
    this.theme = theme
    saveTheme(theme)
    applyTheme(theme)
  }

  /** Turns keeping notes for offline reading on, starting with the recent ones, or off, deleting them. */
  async setKeepOffline(on: boolean): Promise<void> {
    this.keepOffline = on
    saveKeepOffline(on)
    if (!on) return clearKept()
    for (const path of [...this.recent]) {
      if (!this.keepOffline) return
      if (this.index?.get(path)) await this.read(path).catch(() => {})
    }
  }

  /** Turns searching in this browser on, downloading the text of every note, or off, deleting it. */
  async setSearchTexts(on: boolean): Promise<void> {
    await this.texts.setOn(on)
    this.updateTexts()
  }

  private updateTexts(): void {
    const { source, index } = this
    if (source && index && !this.demo) void this.texts.update(index, (path) => source.read(path))
  }

  /** Reads a file of the root, from the copy kept in this browser if there is a current one. */
  async read(path: string): Promise<ReadFile> {
    const rev = this.index?.get(path)?.rev
    try {
      return await readKept(this.source!, { key: `${this.cacheKey}|${lower(path)}`, path, rev }, keptFiles, () => !this.demo && loadKeepOffline())
    } catch (e) {
      noteProblem(e)
      if (!(e instanceof SourceError && e.kind === 'offline')) throw e
      this.offline = true
      const note = await this.texts.read(path)
      if (!note) throw e
      return { blob: new Blob([note.text]), rev: note.rev }
    }
  }

  private loadAccount(): void {
    this.source?.account().then((a) => (this.account = a), () => {})
  }

  async signOut(): Promise<void> {
    // First, so that a download still under way is not kept.
    this.keepOffline = false
    saveKeepOffline(false)
    await clearKept()
    await this.texts.setOn(false)
    await this.source?.signOut()
    await clearListings()
    localStorage.removeItem(RECENT_KEY)
    forgetFolds()
    // The folders open in the tree (ui/Tree.svelte): their names are the user's.
    localStorage.removeItem('xkymd.tree.open')
    location.assign('/app/')
  }

  private async open(source: Source, cacheKey: string): Promise<void> {
    this.source = source
    this.cacheKey = cacheKey
    this.texts.open(cacheKey)
    const cached = cacheKey ? await loadListing(cacheKey) : undefined
    if (cached) {
      this.index = new VaultIndex(source.root, [...cached.entries, ...vaultMarkers(cached.vaults)])
      this.cursor = cached.cursor
      this.revision++
      this.status = 'ready'
    } else {
      this.status = 'loading'
    }
    this.loadAccount()
    await this.sync()
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') void this.sync()
    })
    window.addEventListener('online', () => void this.sync())
    window.addEventListener('offline', () => (this.offline = true))
  }

  /** Fetches what changed in Dropbox since the last listing. */
  async sync(): Promise<void> {
    if (!this.source || this.syncing) return
    this.syncing = true
    try {
      const listing = await this.source.list(this.cursor || undefined)
      this.offline = false
      this.checked = new Date()
      if (listing.reset || !this.index) this.index = new VaultIndex(this.source.root, listing.changes)
      else this.index.apply(listing.changes)
      const changed = listing.reset || listing.changes.length > 0
      this.cursor = listing.cursor
      if (changed) this.revision++
      this.status = 'ready'
      this.updateTexts()
      if (this.cacheKey && changed) {
        await saveListing(this.cacheKey, {
          cursor: this.cursor,
          entries: [...this.index.entries()],
          vaults: this.index.vaultFolders(),
        })
      }
    } catch (e) {
      noteProblem(e)
      if (e instanceof SourceError && e.kind === 'offline') this.offline = true
      if (this.status !== 'ready' && e instanceof SourceError && e.kind === 'not-found') {
        // The chosen folder was moved or deleted: ask again.
        this.error = e.message
        this.hasRoot = false
        this.status = 'choose-root'
      } else if (this.status !== 'ready' || (e instanceof SourceError && e.kind === 'signed-out')) {
        // With a cached index the app still works; say nothing about a failed refresh.
        this.fail(e)
      }
    } finally {
      this.syncing = false
    }
  }

  fail(e: unknown): void {
    noteProblem(e)
    if (e instanceof SourceError && e.kind === 'signed-out') {
      // Dropbox ended the session, perhaps because the user removed the app
      // there: do not leave notes behind.
      void clearKept()
      void this.texts.clear()
      this.status = 'signed-out'
      return
    }
    console.error(e)
    // Only errors written for the user; the technical ones are in the console.
    this.error = e instanceof SourceError ? e.message : t('XkyMD could not open your notes. Try again and, if it keeps happening, report the problem.')
    this.status = 'error'
  }

  remember(path: string): void {
    this.recent = [path, ...this.recent.filter((p) => p !== path)].slice(0, 20)
    localStorage.setItem(RECENT_KEY, JSON.stringify(this.recent))
  }
}

function loadRecent(): string[] {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]')
  } catch {
    return []
  }
}

export const app = new AppState()
