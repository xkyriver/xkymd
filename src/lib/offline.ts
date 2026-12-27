// Notes and images kept in this browser for reading offline. Off until the
// user turns it on, and emptied when they turn it off or sign out.

import { FILES, run } from './cache'
import { SourceError, type Source } from './source'
import { t } from './i18n/index.svelte'

const SETTING = 'xkymd.offline'

const MAX_FILES = 500
const MAX_TOTAL = 200 * 1024 * 1024
/** Bigger files are shown but not kept. */
const MAX_FILE = 20 * 1024 * 1024
/** Trimming reads every record, so it runs once in this many saves. */
const TRIM_EVERY = 25

export function loadKeepOffline(): boolean {
  return localStorage.getItem(SETTING) === 'on'
}

export function saveKeepOffline(on: boolean): void {
  if (on) localStorage.setItem(SETTING, 'on')
  else localStorage.removeItem(SETTING)
}

export interface Kept {
  blob: Blob
  rev?: string
  /** Last opened, epoch milliseconds: the oldest go first. */
  used: number
}

export interface KeptStore {
  get(key: string): Promise<Kept | undefined>
  put(key: string, file: Kept): Promise<void>
  delete(key: string): Promise<void>
}

export interface ReadFile {
  blob: Blob
  /** The revision this copy is of; older than the asked one when read offline. */
  rev?: string
}

/**
 * Reads a file, from the kept copy when it is the current revision, else from
 * the source; without a connection, from whatever copy is kept. `on` is asked
 * again after the download: the user may have signed out meanwhile.
 */
export async function readKept(
  source: Pick<Source, 'read'>,
  file: { key: string; path: string; rev?: string },
  store: KeptStore,
  on: () => boolean,
): Promise<ReadFile> {
  const { key, path, rev } = file
  if (!on()) return { blob: await source.read(path), rev }
  const kept = await store.get(key)
  const save = (blob: Blob, savedRev?: string) => {
    if (on() && blob.size <= MAX_FILE) return store.put(key, { blob, rev: savedRev, used: Date.now() })
  }
  if (kept && rev && kept.rev === rev) {
    await save(kept.blob, rev)
    return { blob: kept.blob, rev }
  }
  try {
    const blob = await source.read(path)
    await save(blob, rev)
    return { blob, rev }
  } catch (e) {
    if (e instanceof SourceError && e.kind === 'offline') {
      if (kept) return { blob: kept.blob, rev: kept.rev }
      throw new SourceError('offline', t('You are offline, and this file is not kept in this browser.'))
    }
    if (e instanceof SourceError && e.kind === 'not-found') await store.delete(key)
    throw e
  }
}

/** Keys to drop, least recently opened first, to get under the limits. */
export function overLimit(files: { key: string; size: number; used: number }[], maxFiles = MAX_FILES, maxTotal = MAX_TOTAL): string[] {
  let total = 0
  let count = 0
  const drop: string[] = []
  for (const f of [...files].sort((a, b) => b.used - a.used)) {
    if (count + 1 > maxFiles || total + f.size > maxTotal) {
      drop.push(f.key)
      continue
    }
    count++
    total += f.size
  }
  return drop
}

let saves = 0

/** The store in IndexedDB. A failure there only means nothing is kept. */
export const keptFiles: KeptStore = {
  async get(key) {
    try {
      return await run(FILES, 'readonly', (s) => s.get(key) as IDBRequest<Kept | undefined>)
    } catch {
      return undefined
    }
  },
  async put(key, file) {
    try {
      await run(FILES, 'readwrite', (s) => s.put(file, key))
      if (++saves % TRIM_EVERY === 0) await trim()
    } catch {
      // Not kept: the file still shows.
    }
  },
  async delete(key) {
    try {
      await run(FILES, 'readwrite', (s) => s.delete(key))
    } catch {
      // Nothing to delete.
    }
  },
}

async function trim(): Promise<void> {
  const [keys, files] = await Promise.all([
    run(FILES, 'readonly', (s) => s.getAllKeys()),
    run(FILES, 'readonly', (s) => s.getAll() as IDBRequest<Kept[]>),
  ])
  // Another tab may have changed the store between the two reads: try next time.
  if (keys.length !== files.length) return
  for (const key of overLimit(files.map((f, i) => ({ key: String(keys[i]), size: f.blob.size, used: f.used })))) await keptFiles.delete(key)
}

export async function clearKept(): Promise<void> {
  try {
    await run(FILES, 'readwrite', (s) => s.clear())
  } catch {
    // Nothing to clear.
  }
}
