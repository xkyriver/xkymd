import type { Entry } from './vault/index'

// The vault listing, kept between visits so the tree shows at once and
// only changes are fetched from Dropbox. Note contents are not stored.

const DB = 'xkymd'
const STORE = 'listing'
// 2: listings saved before could miss notes (a folder reported again lost its
// contents), so they are dropped and fetched whole once.
const VERSION = 2

export interface CachedListing {
  cursor: string
  entries: Entry[]
  /** Folders that hold a '.obsidian' folder. */
  vaults: string[]
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, VERSION)
    req.onupgradeneeded = () => {
      if (req.result.objectStoreNames.contains(STORE)) req.result.deleteObjectStore(STORE)
      req.result.createObjectStore(STORE)
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  try {
    return await new Promise<T>((resolve, reject) => {
      const req = work(db.transaction(STORE, mode).objectStore(STORE))
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
  } finally {
    db.close()
  }
}

export async function loadListing(key: string): Promise<CachedListing | undefined> {
  try {
    return await run('readonly', (s) => s.get(key) as IDBRequest<CachedListing | undefined>)
  } catch {
    return undefined
  }
}

export async function saveListing(key: string, listing: CachedListing): Promise<void> {
  try {
    await run('readwrite', (s) => s.put(listing, key))
  } catch {
    // A missing cache only makes the next visit slower.
  }
}

export async function clearListings(): Promise<void> {
  try {
    await run('readwrite', (s) => s.clear())
  } catch {
    // Nothing to clear.
  }
}
