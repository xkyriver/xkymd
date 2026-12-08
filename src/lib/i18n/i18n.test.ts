import { afterEach, describe, expect, it } from 'vitest'
import { i18n, plural, setLang, t } from './index.svelte'
import { PT } from './pt'

// The app's source as text, read by Vite (no Node types in the app tsconfig).
const SOURCES = import.meta.glob<string>(['/src/**/*.{ts,svelte}', '!/src/**/*.test.ts'], {
  query: '?raw',
  import: 'default',
  eager: true,
})

/** Every literal passed to t() or plural() in the app's source. */
function sourceStrings(): Set<string> {
  const found = new Set<string>()
  const literal = `'((?:[^'\\\\]|\\\\.)*)'`
  const single = new RegExp(`\\bt\\(\\s*${literal}`, 'g')
  const pair = new RegExp(`\\bplural\\([^,]+,\\s*${literal},\\s*${literal}`, 'g')
  for (const code of Object.values(SOURCES)) {
    for (const m of code.matchAll(single)) found.add(m[1])
    for (const m of code.matchAll(pair)) found.add(m[1]).add(m[2])
  }
  return found
}

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort()

describe('Portuguese interface', () => {
  afterEach(() => setLang('en'))

  it('translates every string the app shows', () => {
    const strings = sourceStrings()
    expect(strings.size).toBeGreaterThan(80)
    expect([...strings].filter((s) => !(s in PT))).toEqual([])
  })

  it('has no translations left over from removed text', () => {
    const strings = sourceStrings()
    expect(Object.keys(PT).filter((k) => !strings.has(k))).toEqual([])
  })

  it('keeps the same placeholders', () => {
    for (const [en, pt] of Object.entries(PT)) expect(placeholders(pt), en).toEqual(placeholders(en))
  })

  it('switches language and fills placeholders', () => {
    expect(t('Opens {root} · read-only', { root: '/PKM' })).toBe('Opens /PKM · read-only')
    setLang('pt-PT')
    expect(i18n.lang).toBe('pt-PT')
    expect(t('Opens {root} · read-only', { root: '/PKM' })).toBe('Abre /PKM · só leitura')
    expect(plural(1, '{n} note', '{n} notes')).toBe('1 nota')
    expect(plural(2664, '{n} note', '{n} notes')).toBe('2664 notas')
    expect(t('Text nobody translated')).toBe('Text nobody translated')
  })
})
