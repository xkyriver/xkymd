// Tells an open app that a newer one was published. The published page names
// its version and its files, whose names change with their content, so an
// update shows even if the version number was not raised.

const PAGE = '/app/'
const EVERY = 60 * 60_000

export interface Build {
  version: string
  /** Scripts and styles of the page, sorted. */
  files: string[]
}

/** What a page of the app is made of; null if it is some other page. */
export function buildOf(html: string): Build | null {
  const page = new DOMParser().parseFromString(html, 'text/html')
  const version = page.querySelector<HTMLMetaElement>('meta[name="version"]')?.content
  const files = [...page.querySelectorAll('script[src], link[href]')]
    .map((el) => el.getAttribute('src') ?? el.getAttribute('href')!)
    .filter((path) => path.startsWith('/assets/'))
    .sort()
  return version && files.length ? { version, files } : null
}

class Updates {
  /** The published build, when it is not the one running. */
  available = $state<Build | null>(null)
  private running: Build | null = null

  /** Checks now, every hour, and when the user comes back to the app. */
  watch(): void {
    this.running = buildOf(document.documentElement.outerHTML)
    void this.check()
    setInterval(() => void this.check(), EVERY)
    window.addEventListener('online', () => void this.check())
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') void this.check()
    })
  }

  async check(): Promise<void> {
    if (!this.running) return
    try {
      const res = await fetch(PAGE, { cache: 'no-store' })
      const published = res.ok ? buildOf(await res.text()) : null
      if (published) this.available = String(published.files) === String(this.running.files) ? null : published
    } catch {
      // Offline: ask again later.
    }
  }
}

export const updates = new Updates()
