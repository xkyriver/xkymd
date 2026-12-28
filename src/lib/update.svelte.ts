// Tells an open app that a newer one was published. The published page names
// its version and its files, whose names change with their content, so an
// update shows even if the version number was not raised.

const PAGE = '/app/'
const EVERY = 60 * 60_000
/** A deploy takes about a minute to reach every Cloudflare server. */
const SOON = 60_000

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

/** Whether the files of a page are there: right after a deploy, some may not be. */
async function isReady({ files }: Build): Promise<boolean> {
  const answers = await Promise.all(files.map((path) => fetch(path, { method: 'HEAD', cache: 'no-store' })))
  return answers.every((res) => res.ok && !res.headers.get('Content-Type')?.includes('text/html'))
}

class Updates {
  /** The published build, when it is not the one running. */
  available = $state<Build | null>(null)
  private running: Build | null = null
  private retry = 0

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
      if (!published) return
      const same = String(published.files) === String(this.running.files)
      if (same || (await isReady(published))) {
        this.available = same ? null : published
        return
      }
      // Reloading now could leave the page blank: offer it once it works.
      clearTimeout(this.retry)
      this.retry = window.setTimeout(() => void this.check(), SOON)
    } catch {
      // Offline: ask again later.
    }
  }
}

export const updates = new Updates()
