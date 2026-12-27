// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { blocksOf, goTo, placeIn } from './place'

/** A page of blocks with these heights, scrolled in a 100 px tall scroller. */
function page(heights: number[]) {
  const scroller = document.createElement('main')
  scroller.innerHTML = heights.map(() => '<p>x</p>').join('')
  const blocks = blocksOf(scroller)
  scroller.getBoundingClientRect = () => ({ top: 50, height: 100 }) as DOMRect
  blocks.forEach((el, i) => {
    el.getBoundingClientRect = () => {
      const top = 50 - scroller.scrollTop + heights.slice(0, i).reduce((a, b) => a + b, 0)
      return { top, height: heights[i] } as DOMRect
    }
  })
  return { scroller, blocks, heights }
}

describe('reading position', () => {
  it('comes back to the same block after what is above it grew', () => {
    const { scroller, blocks, heights } = page([60, 60, 200, 80])
    scroller.scrollTop = 150
    const place = placeIn(scroller, blocks)
    expect(place).toEqual({ block: 2, offset: 30 })
    heights[0] = 400
    goTo(place, scroller, blocks)
    expect(scroller.scrollTop).toBe(490)
  })

  it('skips folded blocks, and ignores one that is gone', () => {
    const { scroller, blocks } = page([60, 0, 200])
    scroller.scrollTop = 60
    expect(placeIn(scroller, blocks.slice(0, 2))).toEqual({ block: 0, offset: 60 })
    goTo({ block: 9, offset: 5 }, scroller, blocks)
    expect(scroller.scrollTop).toBe(60)
  })
})
