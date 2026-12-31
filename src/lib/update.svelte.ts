// Tells an open app that a newer one was published: /version.json names the
// version and build on the site (vite.config.ts writes it).

const VERSION_FILE = '/version.json'
const PAGE = '/app/'
const EVERY = 60 * 60_000
/** A deploy takes about a minute to reach every Cloudflare server. */
const SOON = 60_000

/** What /version.json says. */
export interface Published {
  version: string
  build: string
}

/** Whether `a` is newer than `b`: a higher version, or another build of the same one. */
export function isNewer(a: Published, b: Published): boolean {
  const [x, y] = [a, b].map((p) => p.version.split('.').map(Number))
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]
  return a.build !== b.build
}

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

const RUNNING: Published = { version: __APP_VERSION__, build: __APP_BUILD__ }

class Updates {
  /** The published build, when it is newer than the one running. */
  available = $state<Published | null>(null)
  /** The files of the page that is open. */
  private files = ''
  /** The build the user said "Not now" to. */
  private dismissed = ''
  private retry = 0

  /** Checks now, every hour, and when the user comes back to the app. */
  watch(): void {
    this.files = String(buildOf(document.documentElement.outerHTML)?.files)
    void this.check()
    setInterval(() => void this.check(), EVERY)
    window.addEventListener('online', () => void this.check())
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') void this.check()
    })
  }

  /** Hides the notice until the app is opened again or another version comes out. */
  dismiss(): void {
    this.dismissed = this.available?.build ?? ''
    this.available = null
  }

  async check(): Promise<void> {
    try {
      const res = await fetch(VERSION_FILE, { cache: 'no-store' })
      if (!res.ok) return
      const published: Published = await res.json()
      if (typeof published?.version !== 'string' || typeof published.build !== 'string') return
      if (!isNewer(published, RUNNING) || published.build === this.dismissed) {
        this.available = null
      } else if (await this.isReady(published)) {
        this.available = published
      } else {
        // Reloading now could leave the page blank: offer it once it works.
        clearTimeout(this.retry)
        this.retry = window.setTimeout(() => void this.check(), SOON)
      }
    } catch {
      // Offline, or a Wi-Fi portal answered: ask again later.
    }
  }

  /** Whether the new page and its files are there: right after a deploy, some may not be. */
  private async isReady({ version }: Published): Promise<boolean> {
    const res = await fetch(PAGE, { cache: 'no-store' })
    const page = res.ok ? buildOf(await res.text()) : null
    if (page?.version !== version || String(page.files) === this.files) return false
    const answers = await Promise.all(page.files.map((path) => fetch(path, { method: 'HEAD', cache: 'no-store' })))
    return answers.every((file) => file.ok && !file.headers.get('Content-Type')?.includes('text/html'))
  }
}

export const updates = new Updates()
