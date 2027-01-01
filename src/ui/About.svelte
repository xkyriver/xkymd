<script lang="ts">
  // The same in every XKYRIVER app, but for the first part (docs/DECISIONS.md).
  import { i18n, t } from '../lib/i18n/index.svelte'
  import banner from './xkyriver.webp'

  // `report`: where the account menu, which has it, cannot be reached.
  let { report, close }: { report?: () => void; close: () => void } = $props()

  const PRIVACY = 'privacy@xkymd.xkyriver.com'
  const pages = $derived(i18n.lang === 'pt-PT' ? '/pt' : '')
  const site = $derived(`https://xkyriver.com${pages}/`)
  // Cut where the name and the link go.
  const made = $derived(t('Made by {name} on xion', { name: '|' }).split('|'))
  const where = $derived(t('Small, free apps with no tracking. Find them all at {site}.', { site: '|' }).split('|'))
  const facts = $derived([
    ['⛩️', t('Anime enthusiast')],
    ['🎨', t('2D & 3D artist')],
    ['♾️', t('Systems & DevOps engineer')],
    ['🛠️', t('Jack of all trades')],
    ['📍', 'Xion'],
  ])

  let dialog = $state<HTMLDialogElement>()
  let title = $state<HTMLElement>()
  /** Without a connection there is no picture: leave no hole. */
  let picture = $state(true)
  $effect(() => {
    dialog?.showModal()
    // Otherwise the focus goes to a link, and the window opens there.
    title?.focus()
  })
</script>

<dialog class="dialog about" bind:this={dialog} onclose={close} aria-labelledby="about-title">
  <header>
    <h2 id="about-title" tabindex="-1" bind:this={title}>{t('About')}</h2>
    <span class="muted">{t('Version {version}', { version: __APP_VERSION__ })}</span>
  </header>
  <section class="small">
    <p>{t('XkyMD shows the Markdown notes you keep in Dropbox, in any browser, with Obsidian’s links, images and callouts. It only reads them.')} <a href="{pages}/#how">{t('How it works')}</a></p>
    <p class="muted">{t('Published on {date}', { date: __APP_DATE__ })} · <a href="https://github.com/xkyriver/xkymd/blob/main/CHANGELOG.md" target="_blank" rel="noopener noreferrer">{t('Everything that changed, in English')}</a></p>
  </section>
  {#if picture}<img class="about-banner" src={banner} alt="xkyriver" width="960" height="355" loading="lazy" onerror={() => (picture = false)} />{/if}
  <section>
    <p class="about-made">{made[0]}<span class="credit">xkyriver</span>{made[1]}</p>
    <ul>
      {#each facts as [emoji, fact] (emoji)}<li><span aria-hidden="true">{emoji}</span>{fact}</li>{/each}
    </ul>
    <p class="small muted">{where[0]}<a href={site} target="_blank" rel="noopener noreferrer">xkyriver.com</a>{where[1]}</p>
  </section>
  <section class="small about-links">
    {#if report}<button class="link" onclick={() => { dialog?.close(); report() }}>{t('Report a problem')}</button>{/if}
    <a href="{pages}/privacy/">{t('Privacy')}</a>
    <a href="{pages}/terms/">{t('Terms')}</a>
    <a href="https://github.com/xkyriver/xkymd" target="_blank" rel="noopener noreferrer">{t('Source code')}</a>
    <a href="mailto:{PRIVACY}">{PRIVACY}</a>
  </section>
  <div class="dialog-actions">
    <button class="primary" onclick={() => dialog?.close()}>{t('Close')}</button>
  </div>
</dialog>
