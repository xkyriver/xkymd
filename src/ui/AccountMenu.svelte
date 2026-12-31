<script lang="ts">
  // The settings, grouped by subject as in every XKYRIVER app: what is the
  // app's own, this device, the account, help.
  import { app } from '../lib/app.svelte'
  import { i18n, LANGS, locale, setLang, t, type Lang } from '../lib/i18n/index.svelte'
  import type { FoldMode, Theme } from '../lib/settings'
  import Row from './Row.svelte'

  let { report, news, signOut }: { report: () => void; news: () => void; signOut: () => void } = $props()

  const KEPT = $derived(t('Kept in this browser until you sign out or turn this off.'))
  const searchState = $derived.by(() => {
    const { on, busy, done, total } = app.texts
    if (!on) return ''
    return `${busy ? t('Downloading the text of your notes: {done} of {total}', { done, total }) : t('{done} of {total} notes ready to search', { done, total })}. ${KEPT}`
  })
  const checkState = $derived(
    app.syncing
      ? t('Checking…')
      : app.offline
        ? t('Dropbox is not answering')
        : app.checked
          ? t('Checked at {time}', { time: app.checked.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) })
          : '',
  )
</script>

<div class="popover" role="dialog" aria-label={t('Account')}>
  <section>
    <h2>{t('Notes')}</h2>
    <div class="group">
      <Row icon="folder" label={t('Change folder')} state={t('Opens {root} · read-only', { root: app.root || t('the whole Dropbox') })} open={() => app.changeRoot()} />
      <Row icon="refresh" label={t('Check for changes')} state={checkState} warn={app.offline && !app.syncing} act={() => app.sync()} disabled={app.syncing} />
      <Row icon="fold" label={t('Open notes folded')} control="fold-mode">
        <select id="fold-mode" value={app.foldMode} onchange={(e) => app.setFoldMode(e.currentTarget.value as FoldMode)}>
          <option value="long">{t('Long notes only')}</option>
          <option value="always">{t('Always')}</option>
          <option value="never">{t('Never')}</option>
        </select>
      </Row>
      {#if !app.demo}
        <Row icon="download" label={t('Keep opened notes to read offline')} control="keep-offline" state={app.keepOffline ? KEPT : ''}>
          <input id="keep-offline" type="checkbox" aria-describedby="keep-offline-state" checked={app.keepOffline} onchange={(e) => app.setKeepOffline(e.currentTarget.checked)} />
        </Row>
        <Row icon="search" label={t('Search inside notes in this browser')} control="search-texts" state={searchState}>
          <input id="search-texts" type="checkbox" aria-describedby="search-texts-state" checked={app.texts.on} onchange={(e) => app.setSearchTexts(e.currentTarget.checked)} />
        </Row>
      {/if}
    </div>
  </section>

  <section>
    <h2>{t('This device')}</h2>
    <div class="group">
      <Row icon="appearance" label={t('Appearance')} control="theme">
        <select id="theme" value={app.theme} onchange={(e) => app.setTheme(e.currentTarget.value as Theme)}>
          <option value="auto">{t('Same as the device')}</option>
          <option value="light">{t('Light')}</option>
          <option value="dark">{t('Dark')}</option>
        </select>
      </Row>
      <Row icon="globe" label={t('Language')} control="language">
        <select id="language" value={i18n.lang} onchange={(e) => setLang(e.currentTarget.value as Lang)}>
          {#each LANGS as l (l.value)}<option value={l.value}>{l.label}</option>{/each}
        </select>
      </Row>
    </div>
  </section>

  <section>
    <h2>{t('Data and account')}</h2>
    <div class="group">
      {#if app.demo}
        <Row icon="person" label={t('Demo vault')} state={t('built into XkyMD')} />
        <Row icon="leave" label={t('Leave demo')} act={() => app.signOut()} />
      {:else}
        <Row icon="person" label={app.account?.name ?? 'Dropbox'} state={app.account?.email} />
        <Row icon="leave" label={t('Sign out')} open={signOut} />
      {/if}
    </div>
  </section>

  <section>
    <h2>{t('Help')}</h2>
    <div class="group">
      <Row icon="mail" label={t('Report a problem')} open={report} />
      <Row icon="news" label={t('What’s new')} open={news} />
      <Row icon="info" label={t('Version {version}', { version: __APP_VERSION__ })} state={t('Everything that changed, in English')} href="https://github.com/xkyriver/xkymd/blob/main/CHANGELOG.md" external />
      <Row icon="info" label={t('About XkyMD')} href="/" />
    </div>
  </section>
</div>
