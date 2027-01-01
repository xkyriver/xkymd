import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { loadEnv, type Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import pkg from './package.json' with { type: 'json' }

/** Which build this is: the commit when there is one, otherwise the time. */
function buildId(): string {
  try {
    return execSync('git rev-parse --short=12 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  } catch {
    return `t${Date.now()}`
  }
}
const BUILD = buildId()

/** When this version came out, DD/MM/YYYY, from its title in CHANGELOG.md. */
function releaseDate(): string {
  const title = readFileSync('CHANGELOG.md', 'utf8').split('\n').find((line) => line.startsWith(`## ${pkg.version} (`))
  return title?.match(/(\d{4})-(\d\d)-(\d\d)/)?.slice(1).reverse().join('/') ?? ''
}

/** Writes /version.json (served with no-store), so an open app can tell that a newer one is out. */
const versionFile: Plugin = {
  name: 'version-file',
  apply: 'build',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'version.json', source: `${JSON.stringify({ version: pkg.version, build: BUILD })}\n` })
  },
}

/** Who answers for the data, on the privacy pages: XKYMD_CONTROLLER in .env.local, never in the repository. */
const controller = (name: string): Plugin => ({
  name: 'controller',
  transformIndexHtml: { order: 'pre', handler: (html) => html.replaceAll('%CONTROLLER%', () => name.replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`)) },
})

export default defineConfig(({ mode }) => ({
  plugins: [
    svelte(),
    versionFile,
    controller(loadEnv(mode, process.cwd(), 'XKYMD_').XKYMD_CONTROLLER?.trim() || 'xkyriver'),
    // An open app checks that the published page is the version in /version.json.
    // Versions up to 0.6.1 only read this one.
    {
      name: 'version-meta',
      transformIndexHtml: () => [{ tag: 'meta', attrs: { name: 'version', content: pkg.version }, injectTo: 'head' }],
    },
  ],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __APP_BUILD__: JSON.stringify(BUILD),
    __APP_DATE__: JSON.stringify(releaseDate()),
  },
  // Dropbox only accepts registered redirect URIs, so the dev port is fixed.
  server: { port: 5174, strictPort: true },
  // The landing, privacy and terms pages in English and Portuguese (/pt/),
  // and the app itself (/app/).
  build: {
    rollupOptions: {
      output: {
        // "r2": up to 0.6.0 browsers kept these files for a year, wrong answers
        // included. New names leave them all behind. Not a new folder: sw.js and
        // update.svelte.ts look for /assets/.
        entryFileNames: 'assets/[name]-r2-[hash].js',
        chunkFileNames: 'assets/[name]-r2-[hash].js',
        assetFileNames: 'assets/[name]-r2-[hash][extname]',
      },
      input: {
        landing: 'index.html',
        'landing-pt': 'pt/index.html',
        privacy: 'privacy/index.html',
        'privacy-pt': 'pt/privacy/index.html',
        terms: 'terms/index.html',
        'terms-pt': 'pt/terms/index.html',
        app: 'app/index.html',
      },
    },
  },
  // Tests mount components, which needs Svelte's browser build.
  resolve: process.env.VITEST ? { conditions: ['browser'] } : undefined,
  test: {
    include: ['src/**/*.test.ts'],
  },
}))
