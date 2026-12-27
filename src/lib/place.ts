// The reading position of each page in the browser history, so that going back
// (or reloading) returns to the same place. It is kept as the block at the top
// of the screen, not as a distance: images above load later and change that.

import { holdInView } from './images'

export interface Place {
  /** Index in the note's blocks; -1 counts from the top of the page. */
  block: number
  /** Pixels from the top of the block to the top of the screen. */
  offset: number
}

const SAVE_AFTER = 150

/** What a place can refer to. Take them before embeds arrive, so that the same note always gives the same list. */
export function blocksOf(note: HTMLElement): HTMLElement[] {
  return [...note.querySelectorAll<HTMLElement>('h1, h2, h3, h4, h5, h6, p, li, pre, tr')]
}

export function placeIn(scroller: HTMLElement, blocks: HTMLElement[]): Place {
  const top = scroller.getBoundingClientRect().top
  let place: Place = { block: -1, offset: scroller.scrollTop }
  blocks.forEach((el, block) => {
    const r = el.getBoundingClientRect()
    // Folded, or replaced by an embed: not on the page.
    if (r.height && r.top <= top) place = { block, offset: top - r.top }
  })
  return place
}

export function goTo(place: Place, scroller: HTMLElement, blocks: HTMLElement[]): void {
  if (place.block < 0) {
    scroller.scrollTop = place.offset
    return
  }
  const r = blocks[place.block]?.getBoundingClientRect()
  if (r?.height) scroller.scrollTop += r.top - scroller.getBoundingClientRect().top + place.offset
}

/**
 * Starts a page where the user left it, else at `heading`, else at the top,
 * and from then on saves the position in this entry of the history.
 */
export function keepPlace(scroller: HTMLElement, content: HTMLElement, blocks: HTMLElement[] = [], heading: HTMLElement | null = null): () => void {
  const saved = (history.state as { place?: Place } | null)?.place
  const page = location.href
  let timer = 0
  // Until the page settles, its scrolling is ours and not the user's.
  let settling = !!(saved || heading)
  let stop = () => {}
  if (saved) stop = holdInView(() => goTo(saved, scroller, blocks), content, () => (settling = false))
  else if (heading) stop = holdInView(() => heading.scrollIntoView(), content, () => (settling = false))
  else scroller.scrollTo(0, 0)

  const save = () => {
    clearTimeout(timer)
    timer = 0
    if (location.href === page) history.replaceState({ ...history.state, place: placeIn(scroller, blocks) }, '')
  }
  const onScroll = () => {
    if (settling) return
    clearTimeout(timer)
    timer = window.setTimeout(save, SAVE_AFTER)
  }
  // A link may be pressed right after scrolling.
  const flush = () => {
    if (timer) save()
  }
  scroller.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('pointerdown', flush, true)
  return () => {
    stop()
    clearTimeout(timer)
    scroller.removeEventListener('scroll', onScroll)
    window.removeEventListener('pointerdown', flush, true)
  }
}
