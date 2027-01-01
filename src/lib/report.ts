// "Report a problem": the report goes by email, sent by the person from Gmail
// or their own mail program, since XkyMD has no server to receive it. The
// details never have the content or names of notes and folders, the account or
// the sign-in: errors are listed by kind and time only.

import { SourceError } from './source'

/** The landing and legal pages have this address too. */
export const SUPPORT = 'support@xkymd.xkyriver.com'

/** Longer mailto: addresses are cut or refused by some mail programs and systems. */
const MAX_MAILTO = 1900
/** Google refuses addresses much longer than this. */
const MAX_GMAIL = 6000
const MAX_PROBLEMS = 10

interface Problem {
  time: string
  kind: string
  times: number
}

/** The errors since the page opened, newest last. Kept in memory only. */
let problems: Problem[] = []
/** One error may pass through several places. */
let noted = new WeakSet<object>()

/** What kind of error it is, never its text: that may name a note or a folder. */
export function problemKind(err: unknown): string {
  if (err instanceof SourceError) return `dropbox ${err.kind}${err.status ? ` ${err.status}` : ''}`
  const name = err instanceof Error || err instanceof DOMException ? err.name : ''
  return /^[A-Za-z]{1,40}$/.test(name) ? name : 'other'
}

export function noteProblem(err: unknown, now = new Date()): void {
  if (typeof err === 'object' && err) {
    if (noted.has(err)) return
    noted.add(err)
  }
  const kind = problemKind(err)
  const time = `${now.toISOString().slice(0, 16)}Z`
  const last = problems.at(-1)
  if (last?.kind === kind) problems[problems.length - 1] = { time, kind, times: last.times + 1 }
  else problems = [...problems, { time, kind, times: 1 }].slice(-MAX_PROBLEMS)
}

export function clearProblems(): void {
  problems = []
  noted = new WeakSet()
}

export interface Context {
  version: string
  userAgent: string
  language: string
  installed: boolean
  online: boolean
  /** Whether Dropbox answered last time. */
  dropbox: boolean
  notes: 'demo' | 'folder' | 'whole' | 'none'
  keepOffline: boolean
  searchTexts: boolean
}

const onOff = (on: boolean) => (on ? 'on' : 'off')

/** The technical details, in English whatever the language, exactly as they are sent. */
export function details(c: Context): string {
  return [
    `XkyMD ${c.version}`,
    `Browser: ${c.userAgent.slice(0, 250)}`,
    `Language: ${c.language}`,
    `Installed: ${c.installed ? 'yes' : 'no'}`,
    `Network: ${c.online ? 'online' : 'offline'}${c.dropbox ? '' : ', Dropbox not answering'}`,
    `Notes: ${{ demo: 'demo', folder: 'one folder', whole: 'the whole Dropbox', none: 'not open' }[c.notes]}`,
    `Offline reading: ${onOff(c.keepOffline)}`,
    `Search in this browser: ${onOff(c.searchTexts)}`,
    problems.length ? 'Recent errors:' : 'Recent errors: none',
    ...problems.map((p) => `- ${p.time} ${p.kind}${p.times > 1 ? ` (${p.times} times)` : ''}`),
  ].join('\n')
}

export const compose = (message: string, technical: string | null): string =>
  technical === null ? message.trim() : `${message.trim()}\n\n---\n${technical}`

/**
 * The address of a new Gmail message with the report, or null when it is too
 * long for one. Google first asks which account to use: Gmail alone would
 * take the one signed in first.
 */
export function gmail(subject: string, body: string): string | null {
  const message = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(SUPPORT)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
  const url = `https://accounts.google.com/AccountChooser?service=mail&continue=${encodeURIComponent(message)}`
  return url.length <= MAX_GMAIL ? url : null
}

/** The address that opens the mail program, or null when the report is too long for one. */
export function mailto(subject: string, body: string): string | null {
  // Mail programs expect CRLF between lines (RFC 6068).
  const url = `mailto:${SUPPORT}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\r?\n/g, '\r\n'))}`
  return url.length <= MAX_MAILTO ? url : null
}
