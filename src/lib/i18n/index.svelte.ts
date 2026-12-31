// Interface language: English (the source text) or European Portuguese.
// Strings are written in English in the code and looked up in PT by that
// same text, so a missing translation shows the English instead of a key.
// Portuguese addresses the user as "tu", like the other XKYRIVER apps.

import { PT } from './pt'

export type Lang = 'en' | 'pt-PT'

export const LANGS: { value: Lang; label: string }[] = [
  { value: 'en', label: 'English' },
  { value: 'pt-PT', label: 'Português' },
]

const KEY = 'xkymd.lang'

function detect(): Lang {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved === 'en' || saved === 'pt-PT') return saved
  } catch {
    // no storage: follow the browser
  }
  return typeof navigator !== 'undefined' && /^pt/i.test(navigator.language ?? '') ? 'pt-PT' : 'en'
}

export const i18n = $state<{ lang: Lang }>({ lang: detect() })

function mark(lang: Lang): void {
  if (typeof document !== 'undefined') document.documentElement.lang = lang
}
mark(i18n.lang)

export function setLang(lang: Lang): void {
  i18n.lang = lang
  mark(lang)
  try {
    localStorage.setItem(KEY, lang)
  } catch {
    // the choice lasts for this visit
  }
}

/** Locale for numbers and dates: DD/MM/YYYY and 24 hours in both languages. */
export function locale(): string {
  return i18n.lang === 'pt-PT' ? 'pt-PT' : 'en-GB'
}

/** Translates English source text; {name} placeholders take `vars`. */
export function t(en: string, vars?: Record<string, string | number>): string {
  const text = i18n.lang === 'pt-PT' ? (PT[en] ?? en) : en
  return vars ? text.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`)) : text
}

/** `one` or `other` by count, with {n} filled in as a formatted number. */
export function plural(n: number, one: string, other: string, vars?: Record<string, string | number>): string {
  return t(n === 1 ? one : other, { ...vars, n: n.toLocaleString(locale()) })
}
