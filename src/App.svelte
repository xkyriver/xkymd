<script lang="ts">
  import { tick, untrack } from 'svelte'
  import { app } from './lib/app.svelte'
  import { go, router } from './lib/router.svelte'
  import { i18n, LANGS, setLang, t, type Lang } from './lib/i18n/index.svelte'
  import { searchHref } from './lib/markdown/render'
  import { keepPlace } from './lib/place'
  import { markNewsSeen, unseenNews } from './lib/news'
  import { updates } from './lib/update.svelte'
  import { dirname, lower } from './lib/vault/paths'
  import About from './ui/About.svelte'
  import AccountMenu from './ui/AccountMenu.svelte'
  import Footer from './ui/Footer.svelte'
  import Home from './ui/Home.svelte'
  import Loading from './ui/Loading.svelte'
  import Note from './ui/Note.svelte'
  import Report from './ui/Report.svelte'
  import RootChoice from './ui/RootChoice.svelte'
  import Search from './ui/Search.svelte'
  import SignOut from './ui/SignOut.svelte'
  import WhatsNew from './ui/WhatsNew.svelte'
  import Tree, { foldFolders, openFolders, setOpen } from './ui/Tree.svelte'

  /** No keyboard, most likely: do not offer its shortcuts. */
  const TOUCH = matchMedia('(pointer: coarse)').matches

  // Before the app keeps anything, which would look like an earlier visit.
  const unseen = unseenNews()

  app.start()

  let query = $state(router.route.view === 'search' ? router.route.query : '')
  let menuOpen = $state(false)
  let accountOpen = $state(false)
  let reporting = $state(false)
  let signingOut = $state(false)
  let aboutOpen = $state(false)
  let newsOpen = $state<'unseen' | 'all' | null>(null)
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

  /** Opening or closing the notice counts as seen; leaving it there does not. */
  function endNotice() {
    newsNotice = false
    markNewsSeen()
  }

  function showNews(which: 'unseen' | 'all') {
    accountOpen = false
    endNotice()
    newsOpen = which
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
    <Footer about={() => (aboutOpen = true)} />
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
          <AccountMenu report={() => { accountOpen = false; reporting = true }} news={() => showNews('all')} about={() => { accountOpen = false; aboutOpen = true }} signOut={() => { accountOpen = false; signingOut = true }} />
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
          <span>{t('XkyMD was updated.')} <button class="link" onclick={() => showNews('unseen')}>{t('What’s new')}</button></span>
          <button class="icon-button" aria-label={t('Close')} onclick={endNotice}>×</button>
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
        <Footer />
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
          <Loading label={app.status === 'loading' ? t('Reading your notes from Dropbox…') : t('Starting…')} />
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
          <button class="link small" onclick={report}>{t('Report a problem')}</button>
        {/if}
        <nav class="lang-switch small" aria-label={t('Language')}>
          {#each LANGS as l (l.value)}
            <button class="link" aria-pressed={i18n.lang === l.value} onclick={() => setLang(l.value)}>{l.label}</button>
          {/each}
        </nav>
      </div>
    </div>
    <Footer about={() => (aboutOpen = true)} />
  </div>
{/if}

{#if reporting}
  <Report close={() => (reporting = false)} />
{/if}

{#if aboutOpen}
  <About report={app.status === 'ready' ? undefined : report} close={() => (aboutOpen = false)} />
{/if}

{#if signingOut}
  <SignOut close={() => (signingOut = false)} />
{/if}

{#if newsOpen}
  <WhatsNew only={newsOpen === 'unseen' ? unseen : null} close={() => (newsOpen = null)} />
{/if}
