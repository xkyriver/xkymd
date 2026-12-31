// @vitest-environment jsdom
import { flushSync, mount, unmount } from 'svelte'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { setLang, type Lang } from '../lib/i18n/index.svelte'
import Loading from './Loading.svelte'
import { reactiveProps } from './props.test-helper.svelte'

let view: ReturnType<typeof mount>
let props: { label: string }

beforeEach(() => {
  vi.useFakeTimers()
  props = reactiveProps({ label: 'Opening Ideas…' })
  view = mount(Loading, { target: document.body, props })
  flushSync()
})
afterEach(async () => {
  await unmount(view)
  setLang('en')
  vi.restoreAllMocks()
  vi.useRealTimers()
})

const shown = () => document.querySelector('.phrase')?.textContent
const heard = () => document.querySelector('[role=status]')?.textContent
function wait(ms: number) {
  vi.advanceTimersByTime(ms)
  flushSync()
}

it('shows only the label in a short wait', () => {
  expect(shown()).toBe('Opening Ideas…')
  wait(1499)
  expect(shown()).toBe('Opening Ideas…')
})

it.each<Lang>(['en', 'pt-PT'])('changes phrase every 1.5 s, never the same twice in a row (%s)', (lang) => {
  setLang(lang)
  const seen = new Set<string>()
  let last = shown()
  for (let i = 0; i < 500; i++) {
    wait(1500)
    expect(shown()).not.toBe(last)
    seen.add((last = shown())!)
    // Screen readers hear the label alone.
    expect(heard()).toBe('Opening Ideas…')
  }
  expect(document.querySelector('.phrase')!.getAttribute('aria-hidden')).toBe('true')
  // All of them, the label included.
  expect(seen.size).toBe(15)
})

it('starts from the label again when waiting for something else', () => {
  wait(1500)
  props.label = 'Opening Tasks…'
  flushSync()
  expect(shown()).toBe('Opening Tasks…')
  wait(1499)
  expect(shown()).toBe('Opening Tasks…')
})

it('stops and says so when the connection is lost', () => {
  wait(1500)
  window.dispatchEvent(new Event('offline'))
  flushSync()
  expect(shown()).toBeUndefined()
  expect(heard()).toBe('Could not reach Dropbox. Check your connection.')
})

it('says so when there was no connection from the start', () => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  wait(1500)
  expect(shown()).toBeUndefined()
  expect(heard()).toBe('Could not reach Dropbox. Check your connection.')
})
