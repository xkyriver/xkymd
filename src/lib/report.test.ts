// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { clearProblems, compose, details, gmail, mailto, noteProblem, SUPPORT, type Context } from './report'
import { SourceError } from './source'

const context: Context = {
  version: '1.2.3',
  userAgent: 'Browser/1',
  language: 'pt-PT',
  installed: true,
  online: true,
  dropbox: false,
  notes: 'folder',
  keepOffline: true,
  searchTexts: false,
}

describe('problem report', () => {
  beforeEach(clearProblems)

  it('lists errors by kind and time, never by their text', () => {
    const at = new Date('2026-12-31T10:20:30Z')
    noteProblem(new SourceError('not-found', 'There is no folder /Secret in this Dropbox.'), at)
    noteProblem(new SourceError('other', 'Dropbox answered 409: /Secret/note.md', 409), at)
    noteProblem(new TypeError('/Secret/note.md is undefined'), at)
    noteProblem('/Secret', at)
    const text = details(context)
    expect(text).not.toMatch(/secret/i)
    expect(text.split('\n').slice(-4)).toEqual([
      '- 2026-12-31T10:20Z dropbox not-found',
      '- 2026-12-31T10:20Z dropbox other 409',
      '- 2026-12-31T10:20Z TypeError',
      '- 2026-12-31T10:20Z other',
    ])
  })

  it('counts repeated errors, each one once, and keeps the last ten', () => {
    const error = new SourceError('offline', 'x')
    noteProblem(error)
    noteProblem(error)
    noteProblem(new SourceError('offline', 'x'))
    expect(details(context)).toMatch(/dropbox offline \(2 times\)$/)
    for (let i = 0; i < 12; i++) noteProblem(i % 2 ? new TypeError() : new RangeError())
    expect(details(context).match(/^- /gm)).toHaveLength(10)
  })

  it('writes the email, with or without the details', () => {
    expect(compose(' It broke. ', null)).toBe('It broke.')
    const body = compose('It broke.', details(context))
    expect(body).toContain('It broke.\n\n---\nXkyMD 1.2.3')
    // Google asks for the account, then opens the message as it was written.
    const chooser = new URL(gmail('Hi & bye', body)!)
    expect(chooser.origin + chooser.pathname).toBe('https://accounts.google.com/AccountChooser')
    const message = new URL(chooser.searchParams.get('continue')!)
    expect(message.origin).toBe('https://mail.google.com')
    expect(Object.fromEntries(message.searchParams)).toMatchObject({ to: SUPPORT, su: 'Hi & bye', body })
    expect(mailto('Hi', body)).toContain('It%20broke.%0D%0A%0D%0A---')
  })

  it('says when a report is too long for an address', () => {
    expect(mailto('Hi', 'a'.repeat(1900))).toBeNull()
    expect(gmail('Hi', 'a'.repeat(1900))).not.toBeNull()
    expect(gmail('Hi', 'a'.repeat(6000))).toBeNull()
  })
})
