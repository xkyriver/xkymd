// What the user chose for the app to open, per Dropbox account:
// '' for the whole Dropbox, or a folder path such as '/PKM'.

import { normalize } from './vault/paths'

function key(accountId: string): string {
  return `xkymd.root.${accountId}`
}

/** The chosen root, or null when the user has not chosen yet. */
export function loadRoot(accountId: string): string | null {
  const raw = localStorage.getItem(key(accountId))
  return raw === null ? null : normalize(raw)
}

export function saveRoot(accountId: string, root: string): void {
  localStorage.setItem(key(accountId), normalize(root) ?? '')
}

// Light or dark.

export type Theme = 'auto' | 'light' | 'dark'

const THEME_KEY = 'xkymd.theme'

/** "auto" follows the device. */
export function loadTheme(): Theme {
  const v = localStorage.getItem(THEME_KEY)
  return v === 'light' || v === 'dark' ? v : 'auto'
}

export function saveTheme(theme: Theme): void {
  localStorage.setItem(THEME_KEY, theme)
}

/** The styles follow `color-scheme`, which app.css sets from this attribute. */
export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme
}

// The properties (front matter) above a note.

const PROPERTIES_KEY = 'xkymd.properties'

/** Whether they show in full; until the user chooses, only where there is room. */
export function loadPropertiesOpen(): boolean {
  const v = localStorage.getItem(PROPERTIES_KEY)
  return v ? v === 'open' : window.innerWidth > 820
}

export function savePropertiesOpen(open: boolean): void {
  localStorage.setItem(PROPERTIES_KEY, open ? 'open' : 'closed')
}

// Folding long notes.

export type FoldMode = 'always' | 'long' | 'never'

const FOLD_MODE_KEY = 'xkymd.fold.mode'
const FOLDS_KEY = 'xkymd.fold.notes'
const FOLDS_KEPT = 300

/** When notes open folded; "long" by default. */
export function loadFoldMode(): FoldMode {
  const v = localStorage.getItem(FOLD_MODE_KEY)
  return v === 'always' || v === 'never' ? v : 'long'
}

export function saveFoldMode(mode: FoldMode): void {
  localStorage.setItem(FOLD_MODE_KEY, mode)
}

/** Notes long enough to open folded in "long" mode. */
export function isLongNote(text: string): boolean {
  let lines = 1
  for (let i = text.indexOf('\n'); i >= 0 && lines <= 150; i = text.indexOf('\n', i + 1)) lines++
  return lines > 150
}

function readFolds(): Record<string, string[]> {
  try {
    return JSON.parse(localStorage.getItem(FOLDS_KEY) ?? '{}')
  } catch {
    return {}
  }
}

/** The open sections the user left in a note, or null if they never folded it. */
export function loadFolds(noteKey: string): string[] | null {
  return readFolds()[noteKey] ?? null
}

/** Remembers a note's open sections; only the most recent notes are kept. */
export function saveFolds(noteKey: string, ids: string[]): void {
  const all = readFolds()
  delete all[noteKey]
  all[noteKey] = ids
  const keys = Object.keys(all)
  for (const k of keys.slice(0, Math.max(0, keys.length - FOLDS_KEPT))) delete all[k]
  localStorage.setItem(FOLDS_KEY, JSON.stringify(all))
}

export function forgetFolds(): void {
  localStorage.removeItem(FOLDS_KEY)
}
