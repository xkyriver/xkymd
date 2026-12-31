<script lang="ts">
  import { app } from '../lib/app.svelte'
  import { t } from '../lib/i18n/index.svelte'
  import { noteProblem } from '../lib/report'
  import type { Entry } from '../lib/vault/index'
  import { dirname } from '../lib/vault/paths'
  import Loading from './Loading.svelte'

  // Start where the current choice is, so changing it is one click away.
  let mode = $state<'all' | 'folder'>(app.hasRoot && app.root === '' ? 'all' : 'folder')
  let folder = $state(app.hasRoot ? app.root : '')
  let browsing = $state(app.hasRoot && app.root ? dirname(app.root) : '')
  let folders = $state<Entry[] | null>(null)
  let problem = $state('')
  let saving = $state(false)

  const crumbs = $derived(browsing.split('/').filter(Boolean))

  $effect(() => {
    const path = browsing
    folders = null
    problem = ''
    app.source
      ?.listFolders(path)
      .then((list) => {
        if (path === browsing) folders = list
      })
      .catch((e) => {
        console.error(e)
        noteProblem(e)
        if (path === browsing) problem = t('Could not list this folder. Check your connection and try again.')
      })
  })

  function crumbPath(i: number): string {
    return '/' + crumbs.slice(0, i + 1).join('/')
  }

  async function save() {
    saving = true
    await app.chooseRoot(mode === 'all' ? '' : folder)
  }
</script>

<div class="welcome">
  <div class="card choice">
    <img src="/favicon.svg" alt="" width="48" height="48" />
    <h1>{t('What may XkyMD open?')}</h1>
    {#if app.error}<p class="notice error">{app.error}</p>{/if}
    {#if app.account && !app.demo}<p class="small">{t('Signed in as')} <strong>{app.account.email}</strong></p>{/if}
    <p class="muted small">{t('XkyMD only reads: it cannot change or delete anything. You can change this later in the account menu.')}</p>

    <fieldset>
      <label class={['option', { selected: mode === 'folder' }]}>
        <input type="radio" name="mode" value="folder" bind:group={mode} />
        <span>
          <strong>{t('One folder')}</strong>
          <span class="muted small">{t('Notes outside it stay out of sight, even through links.')}</span>
        </span>
      </label>
      <label class={['option', { selected: mode === 'all' }]}>
        <input type="radio" name="mode" value="all" bind:group={mode} />
        <span>
          <strong>{t('My whole Dropbox')}</strong>
          <span class="muted small">{t('Every Markdown note. A large Dropbox takes a while the first time.')}</span>
        </span>
      </label>
    </fieldset>

    {#if mode === 'folder'}
      <div class="picker">
        <nav class="picker-path" aria-label={t('Folder')}>
          <button class="link" onclick={() => (browsing = '')}>Dropbox</button>
          {#each crumbs as c, i (i)}
            <span aria-hidden="true">/</span>
            <button class="link" onclick={() => (browsing = crumbPath(i))}>{c}</button>
          {/each}
        </nav>
        {#if problem}
          <p class="notice error">{problem}</p>
        {:else if folders === null}
          <div class="small picker-empty"><Loading label={t('Loading folders…')} /></div>
        {:else if folders.length === 0}
          <p class="muted small picker-empty">{t('No folders inside.')}</p>
        {:else}
          <ul class="picker-list">
            {#each folders as f (f.path)}
              <li>
                <button class={{ chosen: folder.toLowerCase() === f.path.toLowerCase() }} onclick={() => (folder = f.path)} ondblclick={() => (browsing = f.path)}>
                  {f.name}
                </button>
                <button class="open" aria-label={t('Open {name}', { name: f.name })} onclick={() => (browsing = f.path)}>›</button>
              </li>
            {/each}
          </ul>
        {/if}
        {#if browsing}
          <button class="link use-current" onclick={() => (folder = browsing)}>{t('Use this folder ({name})', { name: crumbs.at(-1) ?? '' })}</button>
        {/if}
      </div>
      <p class="small">{t('Chosen:')} <strong>{folder || t('none yet')}</strong></p>
    {/if}

    <div class="actions">
      {#if app.hasRoot}
        <button class="secondary" onclick={() => app.cancelChangeRoot()} disabled={saving}>{t('Cancel')}</button>
      {/if}
      <button class="primary" onclick={save} disabled={saving || (mode === 'folder' && !folder)}>
        {saving ? t('Opening…') : mode === 'all' ? t('Open my whole Dropbox') : t('Open this folder')}
      </button>
    </div>
  </div>
</div>
