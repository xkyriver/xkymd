// @vitest-environment jsdom
// @vitest-environment-options { "url": "http://localhost/app/" }
import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { app } from '../lib/app.svelte'
import type { Source } from '../lib/source'
import { VaultIndex, type Entry } from '../lib/vault/index'
import Search from './Search.svelte'
import { reactiveProps } from './props.test-helper.svelte'

const note = (name: string): Entry => ({ kind: 'file', path: `/N/${name}.md`, name: `${name}.md` })

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

it('searches inside notes once the user stops typing, and drops late answers', async () => {
  const answers = new Map<string, (found: Entry[]) => void>()
  app.index = new VaultIndex('/N')
  app.source = {
    root: '/N',
    searchContent: (q: string) => new Promise<Entry[]>((resolve) => answers.set(q, resolve)),
  } as unknown as Source

  const props = reactiveProps({ query: 'ol' })
  const view = mount(Search, { target: document.body, props })
  const type = async (query: string, wait: number) => {
    flushSync(() => (props.query = query))
    await vi.advanceTimersByTimeAsync(wait)
  }
  const answer = async (q: string, name: string) => {
    answers.get(q)!([note(name)])
    await vi.advanceTimersByTimeAsync(0)
    await tick()
  }

  flushSync()
  await type('ol', 100)
  await type('old', 500)
  await type('new', 500)
  expect([...answers.keys()]).toEqual(['old', 'new'])

  await answer('old', 'Stale')
  expect(document.body.textContent).not.toContain('Stale')
  await answer('new', 'Fresh news')
  const link = document.querySelector('.results a')!
  expect(link.getAttribute('href')).toBe('#/view?p=%2FN%2FFresh+news.md&q=new')
  expect(link.querySelector('mark')?.textContent).toBe('new')
  await unmount(view)
})
