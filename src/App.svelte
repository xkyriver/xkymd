<script lang="ts">
  import { tick, untrack } from 'svelte'
  import { app } from './lib/app.svelte'
  import { go, router } from './lib/router.svelte'
  import { i18n, LANGS, setLang, t, type Lang } from './lib/i18n/index.svelte'
  import { searchHref } from './lib/markdown/render'
  import { keepPlace } from './lib/place'
  import { markNewsSeen, unseenNews } from './lib/news'
  import type { FoldMode, Theme } from './lib/settings'
  import { updates } from './lib/update.svelte'
  import { dirname, lower } from './lib/vault/paths'
  import Footer from './ui/Footer.svelte'
  import Home from './ui/Home.svelte'
  import Note from './ui/Note.svelte'
  import Report from './ui/Report.svelte'
  import RootChoice from './ui/RootChoice.svelte'
  import Search from './ui/Search.svelte'
  import WhatsNew from './ui/WhatsNew.svelte'
  import Tree, { foldFolders, openFolders, setOpen } from './ui/Tree.svelte'

  const VERSION = __APP_VERSION__
  /** No keyboard, most likely: do not offer its shortcuts. */
  const TOUCH = matchMedia('(pointer: coarse)').matches

  // Before the app keeps anything, which would look like an earlier visit.
  const unseen = unseenNews()

  app.start()

  let query = $state(router.route.view === 'search' ? router.route.query : '')
  let menuOpen = $state(false)
  let accountOpen = $state(false)
  let reporting = $state(false)
  let newsOpen = $state(false)
  let newsNotice = $state(unseen.length > 0)
  let account = $state<HTMLElement>()
  let main = $state<HTMLElement>()
  let sidebar = $state<HTMLElement>()

  const current = $derived(router.route.view === 'note' ? router.route.path : '')

  // Close the drawer on small screens once a note is chosen,
  // and show in the search box what the search page is about.
  $effect(() => {
    const asked = router.route.view === 'search' ? router.route.query : ''
    // Not while typing: a space at the end would be lost.
    if (untrack(() => query.trim()) !== asked) query = asked
    menuOpen = false
  })

  // The notice shows once: from here on this browser has seen it.
  $effect(() => {
    if (app.status === 'ready' && newsNotice && !updates.available) markNewsSeen()
  })

  // The home and search pages keep their position too; notes do it themselves.
  $effect(() => {
    if (main && router.route.view !== 'note') return keepPlace(main, main)
  })

  // Show the open note in the tree.
  $effect(() => {
    if (current && sidebar) void showCurrent(sidebar)
  })

  async function showCurrent(tree: HTMLElement) {
    // The note opens its folders first.
    await tick()
    await new Promise(requestAnimationFrame)
    const row = tree.querySelector('.current')?.getBoundingClientRect()
    const box = tree.getBoundingClientRect()
    const bar = tree.querySelector('.tree-bar')!.clientHeight
    if (row && (row.top < box.top + bar || row.bottom > box.bottom)) tree.scrollTop += row.top - box.top - box.height / 2
  }

  /** Opens a folder in the tree and brings it into view. */
  async function showFolder(path: string) {
    for (let d = path; d.length > app.root.length; d = dirname(d)) setOpen(lower(d), true)
    menuOpen = true
    await tick()
    const rows = [...document.querySelectorAll<HTMLElement>('.sidebar .row')]
    // The folder the app opens has no row of its own: go to the top of the tree.
    const row = rows.find((el) => el.dataset.folder === lower(path)) ?? rows[0]
    row?.scrollIntoView({ block: 'start' })
    row?.focus({ preventScroll: true })
  }

  const report = () => (reporting = true)

  function showNews() {
    accountOpen = false
    newsNotice = false
    newsOpen = true
  }

  function onSearch(event: Event) {
    event.preventDefault()
    if (query.trim()) go(searchHref(query.trim()), router.route.view === 'search')
  }

  /** Closes the account menu when the user touches anything outside it. */
  function onPointerDown(event: PointerEvent) {
    if (accountOpen && !account?.contains(event.target as Node)) accountOpen = false
  }

  function onKey(event: KeyboardEvent) {
    if (event.key === 'Escape' && accountOpen) {
      accountOpen = false
      account?.querySelector('button')?.focus()
      return
    }
    if ((event.key === 'k' && (event.ctrlKey || event.metaKey)) || (event.key === '/' && !isTyping(event))) {
      event.preventDefault()
      document.getElementById('search')?.focus()
    }
  }

  function isTyping(event: KeyboardEvent): boolean {
    const t = event.target as HTMLElement
    return t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)
  }
</script>

<svelte:window onkeydown={onKey} onpointerdowncapture={onPointerDown} />

{#if app.status === 'choose-root'}
  <div class="screen">
    <RootChoice />
    <Footer {report} />
  </div>
{:else if app.status === 'ready'}
  <div class={['shell', { 'menu-open': menuOpen }]}>
    <header class="topbar">
      <button class="icon-button menu-toggle" aria-label={t('Folders')} aria-expanded={menuOpen} onclick={() => (menuOpen = !menuOpen)}>
        <span class="burger" aria-hidden="true"></span>
      </button>
      <a class="brand" href="#/"><img src="/favicon.svg" alt="" width="24" height="24" /><span>XkyMD</span></a>
      <form class="search" role="search" onsubmit={onSearch}>
        <input id="search" type="search" placeholder={TOUCH ? t('Search notes') : t('Search notes  ( / )')} autocomplete="off" bind:value={query} oninput={onSearch} />
      </form>
      <div class="account" bind:this={account}>
        <button class={['icon-button', { syncing: app.syncing }]} aria-label={t('Account')} aria-expanded={accountOpen} onclick={() => (accountOpen = !accountOpen)}>
          <span class="avatar">{(app.account?.name ?? '?').charAt(0)}</span>
        </button>
        {#if accountOpen}
          <div class="popover" role="dialog" aria-label={t('Account')}>
            {#if app.demo}
              <p><strong>{t('Demo vault')}</strong></p>
              <p class="muted">{t('built into XkyMD')}</p>
            {:else}
              <p><strong>{app.account?.name ?? 'Dropbox'}</strong></p>
              {#if app.account?.email}<p class="muted">{app.account.email}</p>{/if}
            {/if}
            <p class="muted">{t('Opens {root} · read-only', { root: app.root || t('the whole Dropbox') })}</p>
            <label class="setting">
              <span>{t('Open notes folded')}</span>
              <select value={app.foldMode} onchange={(e) => app.setFoldMode(e.currentTarget.value as FoldMode)}>
                <option value="long">{t('Long notes only')}</option>
                <option value="always">{t('Always')}</option>
                <option value="never">{t('Never')}</option>
              </select>
            </label>
            {#if !app.demo}
              <label class="setting">
                <span>{t('Keep opened notes to read offline')}</span>
                <input type="checkbox" checked={app.keepOffline} onchange={(e) => app.setKeepOffline(e.currentTarget.checked)} />
              </label>
              <label class="setting">
                <span>{t('Search inside notes in this browser')}</span>
                <input type="checkbox" checked={app.texts.on} onchange={(e) => app.setSearchTexts(e.currentTarget.checked)} />
              </label>
              {#if app.texts.on}
                <p class="muted small">{app.texts.busy ? t('Downloading the text of your notes: {done} of {total}', { done: app.texts.done, total: app.texts.total }) : t('{done} of {total} notes ready to search', { done: app.texts.done, total: app.texts.total })}</p>
              {/if}
              {#if app.keepOffline || app.texts.on}<p class="muted small">{t('Kept in this browser until you sign out or turn this off.')}</p>{/if}
            {/if}
            <label class="setting">
              <span>{t('Theme')}</span>
              <select value={app.theme} onchange={(e) => app.setTheme(e.currentTarget.value as Theme)}>
                <option value="auto">{t('Same as the device')}</option>
                <option value="light">{t('Light')}</option>
                <option value="dark">{t('Dark')}</option>
              </select>
            </label>
            <label class="setting">
              <span>{t('Language')}</span>
              <select value={i18n.lang} onchange={(e) => setLang(e.currentTarget.value as Lang)}>
                {#each LANGS as l (l.value)}<option value={l.value}>{l.label}</option>{/each}
              </select>
            </label>
            <div class="popover-actions">
              <button class="secondary" onclick={() => { accountOpen = false; app.changeRoot() }}>{t('Change folder')}</button>
              <button class="secondary" onclick={() => { accountOpen = false; app.sync() }} disabled={app.syncing}>
                {app.syncing ? t('Checking…') : t('Check for changes')}
              </button>
              <button class="secondary" onclick={() => app.signOut()}>{app.demo ? t('Leave demo') : t('Sign out')}</button>
              <button class="secondary" onclick={() => { accountOpen = false; reporting = true }}>{t('Report a problem')}</button>
              <button class="secondary" onclick={showNews}>{t('What’s new')}</button>
            </div>
            <p class="small muted popover-foot"><a href="/">{t('About XkyMD')}</a> · <a href="https://github.com/xkyriver/xkymd/blob/main/CHANGELOG.md" target="_blank" rel="noopener noreferrer">{t('Version {version}', { version: VERSION })}</a></p>
          </div>
        {/if}
      </div>
    </header>

    <nav class="sidebar" aria-label={t('Notes')} bind:this={sidebar}>
      <div class="tree-bar">
        <button onclick={foldFolders} disabled={!Object.keys(openFolders).length}>{t('Fold folders')}</button>
      </div>
      <Tree dir={app.root} {current} />
    </nav>
    <button class="scrim" aria-label={t('Close folders')} tabindex="-1" onclick={() => (menuOpen = false)}></button>

    <div class="content">
      {#if updates.available}
        <div class="update" role="status">
          <span>{t('A new version is available.')}</span>
          <span class="update-actions">
            <button class="secondary" onclick={() => updates.dismiss()}>{t('Not now')}</button>
            <button class="primary" onclick={() => location.reload()}>{t('Update')}</button>
          </span>
        </div>
      {:else if newsNotice}
        <div class="update" role="status">
          <span>{t('XkyMD was updated.')} <button class="link" onclick={showNews}>{t('What’s new')}</button></span>
          <button class="icon-button" aria-label={t('Close')} onclick={() => (newsNotice = false)}>×</button>
        </div>
      {/if}
      <main bind:this={main}>
        <div class="view">
          {#if app.offline && !app.demo}
            <p class="offline" role="status">{app.keepOffline || app.texts.on ? t('Offline: showing the notes kept in this browser.') : t('Offline: notes cannot be opened until Dropbox answers.')}</p>
          {/if}
          {#if router.route.view === 'note'}
            <Note path={router.route.path} heading={router.route.heading} query={router.route.query} {showFolder} />
          {:else if router.route.view === 'search'}
            <Search query={router.route.query} />
          {:else}
            <Home {showFolder} />
          {/if}
        </div>
        <Footer {report} />
      </main>
    </div>
  </div>
{:else}
  <div class="screen">
    <div class="welcome">
      <div class="card">
        <img src="/favicon.svg" alt="" width="56" height="56" />
        <h1>XkyMD</h1>
        {#if app.status === 'starting' || app.status === 'loading'}
          <p class="muted">{app.status === 'loading' ? t('Reading your notes from Dropbox…') : t('Starting…')}</p>
          <div class="spinner" aria-hidden="true"></div>
        {:else if app.status === 'signed-out'}
          <p>{t('Read your Markdown notes from Dropbox, with Obsidian links, images and callouts.')}</p>
          <button class="primary" onclick={() => app.signIn()}>{t('Sign in with Dropbox')}</button>
          <p class="muted small">{t('Read-only: XkyMD cannot change or delete anything. After signing in you choose whether it opens one folder or your whole Dropbox.')}</p>
          <p class="small welcome-links"><a href="/app/?demo">{t('Try the demo vault')}</a><a href="/">{t('About XkyMD')}</a></p>
        {:else if app.status === 'no-app-key'}
          <p>{t('This copy of XkyMD has no Dropbox app key yet.')}</p>
          <p class="muted small">{t('Set the Dropbox app key in .env.local (see the README).')}</p>
          <p class="small welcome-links"><a href="/app/?demo">{t('Try the demo vault')}</a><a href="/">{t('About XkyMD')}</a></p>
        {:else if app.status === 'error'}
          <p class="notice error">{app.error}</p>
          <button class="primary" onclick={() => location.reload()}>{t('Try again')}</button>
        {/if}
        <nav class="lang-switch small" aria-label={t('Language')}>
          {#each LANGS as l (l.value)}
            <button class="link" aria-pressed={i18n.lang === l.value} onclick={() => setLang(l.value)}>{l.label}</button>
          {/each}
        </nav>
      </div>
    </div>
    <Footer {report} />
  </div>
{/if}

{#if reporting}
  <Report close={() => (reporting = false)} />
{/if}

{#if newsOpen}
  <WhatsNew {unseen} close={() => (newsOpen = false)} />
{/if}
