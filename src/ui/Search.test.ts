// @vitest-environment jsdom
// @vitest-environment-options { "url": "http://localhost/app/" }
import { flushSync, mount, tick, unmount } from 'svelte'
import { expect, it } from 'vitest'
import { app } from '../lib/app.svelte'
import type { Source } from '../lib/source'
import { VaultIndex, type Entry } from '../lib/vault/index'
import Search from './Search.svelte'
import { reactiveProps } from './props.test-helper.svelte'

const note = (name: string): Entry => ({ kind: 'file', path: `/N/${name}.md`, name: `${name}.md` })

it('drops an answer that arrives after the query changed', async () => {
  const answers = new Map<string, (found: Entry[]) => void>()
  app.index = new VaultIndex('/N')
  app.source = {
    root: '/N',
    searchContent: (q: string) => new Promise<Entry[]>((resolve) => answers.set(q, resolve)),
  } as unknown as Source

  const props = reactiveProps({ query: 'old' })
  const view = mount(Search, { target: document.body, props })
  const button = () => document.querySelector('button')!
  const answer = async (q: string, name: string) => {
    answers.get(q)!([note(name)])
    await new Promise((r) => setTimeout(r))
    await tick()
  }

  flushSync()
  button().click()
  flushSync(() => (props.query = 'new'))
  expect(button().disabled).toBe(false)
  button().click()

  await answer('old', 'Stale')
  expect(document.body.textContent).not.toContain('Stale')
  expect(button().disabled).toBe(true)

  await answer('new', 'Fresh')
  expect(document.body.textContent).toContain('Fresh')
  await unmount(view)
})
