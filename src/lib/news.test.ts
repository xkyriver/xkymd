// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import changelog from '../../CHANGELOG.md?raw'
import { markNewsSeen, NEWS, unseenNews } from './news'
import { higher } from './version'

const item = { en: 'x', 'pt-PT': 'x' }
const news = ['0.10.0', '0.9.0', '0.8.0', '0.7.0'].map((version) => ({ version, date: '01/01/2027', items: [item] }))
const unseen = (running = '0.10.0') => unseenNews(news, running).map((n) => n.version)

describe('news', () => {
  beforeEach(() => localStorage.clear())

  it('says nothing to someone new, now or later', () => {
    localStorage.setItem('xkymd.lang', 'pt-PT')
    expect(unseen()).toEqual([])
    localStorage.setItem('xkymd.recent', '[]')
    expect(unseen()).toEqual([])
  })

  it('shows what is new to someone who used a version without this list', () => {
    localStorage.setItem('xkymd.recent', '[]')
    expect(unseen()).toEqual(['0.10.0', '0.9.0', '0.8.0'])
  })

  it('shows every version skipped, once', () => {
    markNewsSeen('0.8.1')
    expect(unseen()).toEqual(['0.10.0', '0.9.0'])
    markNewsSeen('0.10.0')
    expect(unseen()).toEqual([])
  })

  it('says nothing after a fix', () => {
    markNewsSeen('0.10.0')
    expect(unseen('0.10.1')).toEqual([])
  })

  it('is in order, matches the changelog and has this version if it is not a fix', () => {
    NEWS.forEach((n, i) => {
      const [day, month, year] = n.date.split('/')
      expect(changelog).toContain(`## ${n.version} (${year}-${month}-${day})`)
      expect(n.items.length).toBeGreaterThan(0)
      if (i) expect(higher(NEWS[i - 1].version, n.version)).toBe(true)
    })
    if (__APP_VERSION__.endsWith('.0')) expect(NEWS[0].version).toBe(__APP_VERSION__)
  })
})
