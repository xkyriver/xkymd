/// <reference types="svelte" />
/// <reference types="vite/client" />

declare const __APP_VERSION__: string
declare const __APP_BUILD__: string
/** DD/MM/YYYY, from CHANGELOG.md. */
declare const __APP_DATE__: string

interface ImportMetaEnv {
  readonly VITE_DROPBOX_APP_KEY?: string
}

declare module 'markdown-it-mark' {
  import type { MarkdownIt } from 'markdown-it'
  const plugin: (md: MarkdownIt) => void
  export default plugin
}
