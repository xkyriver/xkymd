// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { findIn, pieces } from './find'

function found(html: string, query: string): string[] {
  const el = document.createElement('div')
  el.innerHTML = html
  return findIn(el, query).map(String)
}

describe('finding the text searched for', () => {
  it('ignores case and accents, also when the accent is a character of its own', () => {
    expect(found('<p>Reunião e <b>REUNIAO</b>, reunia\u0303o.</p>', 'reuniao')).toEqual(['Reunião', 'REUNIAO', 'reunia\u0303o'])
  })

  it('prefers the whole text to its words', () => {
    expect(found('<p>new server, server</p>', 'new server')).toEqual(['new server'])
    expect(found('<p>server, a new one</p>', 'new server')).toEqual(['server', 'new'])
  })

  it('finds a tag, else its word, but not the text of buttons', () => {
    expect(found('<p>#plan and plan</p>', '#plan')).toEqual(['#plan'])
    expect(found('<p>a plan</p><button>plan</button>', '#plan')).toEqual(['plan'])
    expect(found('<p>nothing</p>', '')).toEqual([])
  })

  it('splits names, without overlaps', () => {
    expect(pieces('Server list', 'server serv')).toEqual([
      { text: 'Server', hit: true },
      { text: ' list', hit: false },
    ])
  })
})
