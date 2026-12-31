import type { Change, Entry } from './vault/index'

/** A listing of the root: everything on the first call, then only changes since `cursor`. */
export interface Listing {
  changes: Change[]
  cursor: string
  /** True when `changes` is a full listing that replaces what the caller had. */
  reset: boolean
}

export interface Account {
  name: string
  email: string
}

/** Where notes come from: Dropbox, or the built-in demo vault. */
export interface Source {
  readonly root: string
  readonly kind: 'dropbox' | 'demo'
  list(cursor?: string): Promise<Listing>
  read(path: string): Promise<Blob>
  /** A URL the browser can open in a new tab to show or download the file. */
  link(path: string): Promise<string>
  /**
   * Folders directly inside `path`, for choosing the root. Names only, and
   * the one call not limited to the root, since it runs before there is one.
   */
  listFolders(path: string): Promise<Entry[]>
  /** Searches inside notes, where the provider can. */
  searchContent(query: string): Promise<Entry[]>
  account(): Promise<Account>
  signOut(): Promise<void>
}

/** Errors the UI explains to the user; anything else is unexpected. */
export class SourceError extends Error {
  readonly kind: 'signed-out' | 'not-found' | 'offline' | 'reset' | 'other'
  /** What Dropbox answered, when that helps to find the cause. */
  readonly status?: number
  constructor(kind: SourceError['kind'], message: string, status?: number) {
    super(message)
    this.kind = kind
    this.status = status
  }
}
