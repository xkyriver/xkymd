// Dropbox sign-in: OAuth 2 authorization code flow with PKCE, entirely in
// the browser (no client secret). token_access_type=offline gives a refresh
// token, so the user signs in once per browser.

import { t } from '../i18n/index.svelte'
import { SourceError } from '../source'

const AUTHORIZE_URL = 'https://www.dropbox.com/oauth2/authorize'
const TOKEN_URL = 'https://api.dropboxapi.com/oauth2/token'
const REVOKE_URL = 'https://api.dropboxapi.com/2/auth/token/revoke'

/** Read-only on purpose: the app cannot change or delete anything in Dropbox. */
export const SCOPES = ['account_info.read', 'files.metadata.read', 'files.content.read']

const TOKENS_KEY = 'xkymd.dropbox.tokens'
const PENDING_KEY = 'xkymd.dropbox.pending'

export interface Tokens {
  access: string
  /** Epoch milliseconds. */
  expiresAt: number
  refresh: string
  accountId: string
}

interface Pending {
  verifier: string
  state: string
  /** The hash route to return to after signing in. */
  hash: string
}

/** The app's page: register it (with the dev and live origins) in the Dropbox app console. */
export function redirectUri(): string {
  return location.origin + '/app/'
}

export function loadTokens(): Tokens | null {
  try {
    const raw = localStorage.getItem(TOKENS_KEY)
    return raw ? (JSON.parse(raw) as Tokens) : null
  } catch {
    return null
  }
}

function saveTokens(tokens: Tokens | null): void {
  if (tokens) localStorage.setItem(TOKENS_KEY, JSON.stringify(tokens))
  else localStorage.removeItem(TOKENS_KEY)
}

function base64url(bytes: Uint8Array): string {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function randomString(bytes = 32): string {
  return base64url(crypto.getRandomValues(new Uint8Array(bytes)))
}

export async function challengeFor(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  return base64url(new Uint8Array(digest))
}

/** Leaves the page for Dropbox's sign-in screen. */
export async function startSignIn(appKey: string): Promise<void> {
  const pending: Pending = { verifier: randomString(48), state: randomString(16), hash: location.hash }
  sessionStorage.setItem(PENDING_KEY, JSON.stringify(pending))
  const params = new URLSearchParams({
    client_id: appKey,
    response_type: 'code',
    redirect_uri: redirectUri(),
    code_challenge: await challengeFor(pending.verifier),
    code_challenge_method: 'S256',
    token_access_type: 'offline',
    scope: SCOPES.join(' '),
    state: pending.state,
  })
  location.assign(`${AUTHORIZE_URL}?${params}`)
}

/**
 * Called on every page load. If Dropbox just sent the user back with a code,
 * trades it for tokens, cleans the address bar and returns them.
 */
export async function finishSignIn(appKey: string): Promise<Tokens | null> {
  const query = new URLSearchParams(location.search)
  const code = query.get('code')
  const error = query.get('error')
  if (!code && !error) return null
  const raw = sessionStorage.getItem(PENDING_KEY)
  sessionStorage.removeItem(PENDING_KEY)
  const pending = raw ? (JSON.parse(raw) as Pending) : null
  history.replaceState(null, '', location.pathname + (pending?.hash ?? ''))
  if (error === 'access_denied') throw new SourceError('other', t('Dropbox sign-in was cancelled.'))
  if (error) {
    // Never on the screen: anyone can write it in a link.
    console.error(`Dropbox sign-in: ${error}`, query.get('error_description'))
    throw new SourceError('other', t('Dropbox did not accept the sign-in. Try to sign in again.'))
  }
  if (!pending || query.get('state') !== pending.state) throw new SourceError('other', t('Sign-in did not match this tab. Try again.'))

  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    body: new URLSearchParams({
      code: code!,
      grant_type: 'authorization_code',
      code_verifier: pending.verifier,
      client_id: appKey,
      redirect_uri: redirectUri(),
    }),
  }).catch(() => {
    throw new SourceError('offline', t('Could not reach Dropbox. Check your connection.'))
  })
  if (!res.ok) throw new SourceError('other', t('Dropbox did not accept the sign-in. Try to sign in again.'), res.status)
  const body = await res.json()
  const tokens: Tokens = {
    access: body.access_token,
    expiresAt: Date.now() + body.expires_in * 1000,
    refresh: body.refresh_token,
    accountId: body.account_id,
  }
  saveTokens(tokens)
  return tokens
}

/** Hands out a valid access token, refreshing it shortly before it expires. */
export class Session {
  private tokens: Tokens
  private refreshing: Promise<string> | null = null
  private readonly appKey: string

  constructor(appKey: string, tokens: Tokens) {
    this.appKey = appKey
    this.tokens = tokens
  }

  async accessToken(forceRefresh = false): Promise<string> {
    if (!forceRefresh && Date.now() < this.tokens.expiresAt - 60_000) return this.tokens.access
    this.refreshing ??= this.refresh().finally(() => (this.refreshing = null))
    return this.refreshing
  }

  private async refresh(): Promise<string> {
    const res = await fetch(TOKEN_URL, {
      method: 'POST',
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: this.tokens.refresh,
        client_id: this.appKey,
      }),
    })
    if (res.status === 400 || res.status === 401) {
      saveTokens(null)
      throw new SignedOut()
    }
    if (!res.ok) throw new Error(`Dropbox token refresh failed (${res.status}).`)
    const body = await res.json()
    this.tokens = { ...this.tokens, access: body.access_token, expiresAt: Date.now() + body.expires_in * 1000 }
    saveTokens(this.tokens)
    return this.tokens.access
  }

  /** Revokes the refresh token at Dropbox and forgets it here. */
  async signOut(): Promise<void> {
    try {
      const token = await this.accessToken()
      await fetch(REVOKE_URL, { method: 'POST', headers: { Authorization: `Bearer ${token}` } })
    } catch {
      // Forget the tokens anyway.
    }
    saveTokens(null)
  }
}

export class SignedOut extends Error {
  constructor() {
    super('Signed out of Dropbox.')
  }
}
