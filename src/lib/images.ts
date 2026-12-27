// Images in notes: downloaded when they are about to be seen, and kept in
// memory so that going back to a note does not download them again.

import type { ReadFile } from './offline'
import { lower } from './vault/paths'

const MAX_TOTAL = 64 * 1024 * 1024

export class ImageMemory {
  /** Oldest use first: a Map keeps the order of insertion. */
  private kept = new Map<string, ReadFile>()
  private loading = new Map<string, Promise<Blob>>()
  private total = 0
  private readonly read: (path: string) => Promise<ReadFile>
  private readonly max: number

  constructor(read: (path: string) => Promise<ReadFile>, max = MAX_TOTAL) {
    this.read = read
    this.max = max
  }

  /** The image at `path`, from memory if it is still revision `rev`. */
  get(path: string, rev?: string): Promise<Blob> {
    const key = lower(path)
    const kept = this.kept.get(key)
    if (kept && (!rev || kept.rev === rev)) {
      this.kept.delete(key)
      this.kept.set(key, kept)
      return Promise.resolve(kept.blob)
    }
    // The same image twice in a note is one download.
    const id = `${key}|${rev ?? ''}`
    let loading = this.loading.get(id)
    if (!loading) {
      loading = this.read(path)
        .then((file) => {
          this.keep(key, file)
          return file.blob
        })
        .finally(() => this.loading.delete(id))
      this.loading.set(id, loading)
    }
    return loading
  }

  /** Forgets every image, so that each is read again when needed. */
  clear(): void {
    this.kept.clear()
    this.total = 0
  }

  private keep(key: string, file: ReadFile): void {
    this.drop(key)
    if (file.blob.size > this.max) return
    this.kept.set(key, file)
    this.total += file.blob.size
    for (const oldest of this.kept.keys()) {
      if (this.total <= this.max) break
      this.drop(oldest)
    }
  }

  private drop(key: string): void {
    const file = this.kept.get(key)
    if (!file) return
    this.total -= file.blob.size
    this.kept.delete(key)
  }
}

/**
 * Calls `load` for each watched image once it is within about a screen of what
 * shows in `scroller`. Images in folded sections wait until those are opened.
 */
export function whenNear(scroller: Element | null, load: (img: HTMLImageElement) => void) {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue
        observer.unobserve(e.target)
        load(e.target as HTMLImageElement)
      }
    },
    { root: scroller, rootMargin: '100% 0px' },
  )
  return { watch: (img: HTMLImageElement) => observer.observe(img), stop: () => observer.disconnect() }
}

/**
 * Scrolls to `target` and keeps it there while images and embedded notes above
 * it arrive and push it down, until the user does something or 10 s pass.
 */
export function holdInView(target: HTMLElement, content: HTMLElement): () => void {
  // The observer also reports once on starting.
  const observer = new ResizeObserver(() => target.scrollIntoView())
  const inputs = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const
  const stop = () => {
    observer.disconnect()
    clearTimeout(timer)
    for (const type of inputs) window.removeEventListener(type, stop, true)
  }
  const timer = setTimeout(stop, 10_000)
  for (const type of inputs) window.addEventListener(type, stop, { capture: true, passive: true })
  target.scrollIntoView()
  observer.observe(content)
  return stop
}
