import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vitest/config'
import pkg from './package.json' with { type: 'json' }

export default defineConfig({
  plugins: [
    svelte(),
    // An open app reads this from the published page to know it is out of date.
    {
      name: 'version-meta',
      transformIndexHtml: () => [{ tag: 'meta', attrs: { name: 'version', content: pkg.version }, injectTo: 'head' }],
    },
  ],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  // Dropbox only accepts registered redirect URIs, so the dev port is fixed.
  server: { port: 5174, strictPort: true },
  // The landing page in English (/) and Portuguese (/pt/), and the app
  // itself (/app/).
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
        app: 'app/index.html',
      },
    },
  },
  // Tests mount components, which needs Svelte's browser build.
  resolve: process.env.VITEST ? { conditions: ['browser'] } : undefined,
  test: {
    include: ['src/**/*.test.ts'],
  },
})
