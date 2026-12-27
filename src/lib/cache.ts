import type { Entry } from './vault/index'

// The vault listing, kept between visits so the tree shows at once and
// only changes are fetched from Dropbox. The same database holds the notes kept
// for offline reading (offline.ts) and the text of every note for searching
// (texts.svelte.ts), when the user asks for them.

const DB = 'xkymd'
const STORE = 'listing'
export const FILES = 'files'
export const TEXTS = 'texts'
// 2: listings saved before could miss notes (a folder reported again lost its
// contents), so they are dropped and fetched whole once.
// 3: adds the files kept for offline reading.
// 4: adds the texts kept for searching.
const VERSION = 4

export interface CachedListing {
  cursor: string
  entries: Entry[]
  /** Folders that hold a '.obsidian' folder. */
  vaults: string[]
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, VERSION)
    req.onupgradeneeded = ({ oldVersion }) => {
      const db = req.result
      if (oldVersion === 1) db.deleteObjectStore(STORE)
      if (oldVersion < 2) db.createObjectStore(STORE)
      if (oldVersion < 3) db.createObjectStore(FILES)
      if (oldVersion < 4) db.createObjectStore(TEXTS)
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export async function run<T>(
  name: string,
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await open()
  try {
    return await new Promise<T>((resolve, reject) => {
      const req = work(db.transaction(name, mode).objectStore(name))
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
  } finally {
    db.close()
  }
}

export async function loadListing(key: string): Promise<CachedListing | undefined> {
  try {
    return await run(STORE, 'readonly', (s) => s.get(key) as IDBRequest<CachedListing | undefined>)
  } catch {
    return undefined
  }
}

export async function saveListing(key: string, listing: CachedListing): Promise<void> {
  try {
    await run(STORE, 'readwrite', (s) => s.put(listing, key))
  } catch {
    // A missing cache only makes the next visit slower.
  }
}

export async function clearListings(): Promise<void> {
  try {
    await run(STORE, 'readwrite', (s) => s.clear())
  } catch {
    // Nothing to clear.
  }
}
