// @vitest-environment jsdom
// @vitest-environment-options { "url": "http://localhost/app/" }
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { challengeFor, finishSignIn, loadTokens, Session, SignedOut, type Tokens } from './auth'

const HOUR = 3_600_000
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
const tokens = (expiresAt: number): Tokens => ({ access: 'old', refresh: 'refresh', accountId: 'a', expiresAt })

/** The form fields of the nth request to Dropbox. */
function sent(fetch: ReturnType<typeof vi.fn>, n = 0): Record<string, string> {
  return Object.fromEntries(fetch.mock.calls[n][1].body as URLSearchParams)
}

function stubFetch(answer: () => Promise<Response>) {
  const fetch = vi.fn(answer)
  vi.stubGlobal('fetch', fetch)
  return fetch
}

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  history.replaceState(null, '', '/app/')
})
afterEach(() => vi.unstubAllGlobals())

describe('coming back from Dropbox', () => {
  const pending = () =>
    sessionStorage.setItem('xkymd.dropbox.pending', JSON.stringify({ verifier: 'v', state: 's', hash: '#/view?p=%2Fa.md' }))

  it('trades the code for tokens and takes it out of the address', async () => {
    const fetch = stubFetch(async () => json({ access_token: 'A', refresh_token: 'R', account_id: 'id', expires_in: 14400 }))
    pending()
    history.replaceState(null, '', '/app/?code=secret&state=s')
    const got = await finishSignIn('key')
    expect(got).toMatchObject({ access: 'A', refresh: 'R', accountId: 'id' })
    expect(loadTokens()).toEqual(got)
    expect(sent(fetch)).toMatchObject({ code: 'secret', code_verifier: 'v', client_id: 'key', redirect_uri: 'http://localhost/app/' })
    expect(location.href).toBe('http://localhost/app/#/view?p=%2Fa.md')
    expect(sessionStorage.length).toBe(0)
  })

  it('refuses a code this tab did not ask for', async () => {
    const fetch = stubFetch(async () => json({}))
    pending()
    history.replaceState(null, '', '/app/?code=planted&state=other')
    await expect(finishSignIn('key')).rejects.toThrow('did not match')
    history.replaceState(null, '', '/app/?code=planted&state=s')
    await expect(finishSignIn('key')).rejects.toThrow('did not match')
    expect(fetch).not.toHaveBeenCalled()
    expect(loadTokens()).toBeNull()
  })

  it('says when the user cancelled, and does nothing on an ordinary visit', async () => {
    expect(await finishSignIn('key')).toBeNull()
    pending()
    history.replaceState(null, '', '/app/?error=access_denied&state=s')
    await expect(finishSignIn('key')).rejects.toThrow('cancelled')
    // What a link says about the error never reaches the screen.
    vi.spyOn(console, 'error').mockImplementation(() => {})
    history.replaceState(null, '', '/app/?error=other&error_description=Call+this+number&state=s')
    await expect(finishSignIn('key')).rejects.toThrow('Dropbox did not accept the sign-in. Try to sign in again.')
  })

  it('derives the PKCE challenge as in RFC 7636', async () => {
    expect(await challengeFor('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM')
  })
})

describe('Session', () => {
  it('uses the access token until shortly before it expires', async () => {
    const fetch = stubFetch(async () => json({ access_token: 'new', expires_in: 14400 }))
    expect(await new Session('key', tokens(Date.now() + HOUR)).accessToken()).toBe('old')
    expect(fetch).not.toHaveBeenCalled()
    expect(await new Session('key', tokens(Date.now() + 30_000)).accessToken()).toBe('new')
  })

  it('refreshes once for requests made together, and keeps the refresh token', async () => {
    const fetch = stubFetch(async () => json({ access_token: 'new', expires_in: 14400 }))
    const session = new Session('key', tokens(0))
    expect(await Promise.all([session.accessToken(), session.accessToken()])).toEqual(['new', 'new'])
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(sent(fetch)).toMatchObject({ grant_type: 'refresh_token', refresh_token: 'refresh' })
    expect(loadTokens()).toMatchObject({ access: 'new', refresh: 'refresh', accountId: 'a' })
  })

  it('forgets the tokens when Dropbox ended the session, not when it is down', async () => {
    localStorage.setItem('xkymd.dropbox.tokens', JSON.stringify(tokens(0)))
    stubFetch(async () => json({}, 503))
    await expect(new Session('key', tokens(0)).accessToken()).rejects.not.toBeInstanceOf(SignedOut)
    expect(loadTokens()).not.toBeNull()
    stubFetch(async () => json({}, 400))
    await expect(new Session('key', tokens(0)).accessToken()).rejects.toBeInstanceOf(SignedOut)
    expect(loadTokens()).toBeNull()
  })

  it('forgets the tokens on sign-out even without a connection', async () => {
    localStorage.setItem('xkymd.dropbox.tokens', JSON.stringify(tokens(Date.now() + HOUR)))
    stubFetch(() => Promise.reject(new TypeError('network')))
    await new Session('key', tokens(Date.now() + HOUR)).signOut()
    expect(loadTokens()).toBeNull()
  })
})
