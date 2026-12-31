<script lang="ts">
  import { app } from '../lib/app.svelte'
  import { i18n, t } from '../lib/i18n/index.svelte'
  import { compose, details, gmail, mailto, SUPPORT } from '../lib/report'

  let { close }: { close: () => void } = $props()

  const subject = `XkyMD ${__APP_VERSION__}: ${t('problem')}`
  const technical = details({
    version: __APP_VERSION__,
    userAgent: navigator.userAgent,
    language: i18n.lang,
    installed: matchMedia('(display-mode: standalone)').matches,
    online: navigator.onLine,
    dropbox: !app.offline,
    notes: !app.source || !app.hasRoot ? 'none' : app.demo ? 'demo' : app.root ? 'folder' : 'whole',
    keepOffline: app.keepOffline,
    searchTexts: app.texts.on,
  })

  let dialog = $state<HTMLDialogElement>()
  let message = $state('')
  let include = $state(true)
  let said = $state('')
  const body = $derived(compose(message, include ? technical : null))

  $effect(() => dialog?.showModal())

  async function copy(): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(body)
      said = t('Report copied.')
      return true
    } catch {
      said = t('The report could not be copied. Select the text and copy it yourself.')
      return false
    }
  }

  async function email(address: typeof gmail) {
    said = ''
    let url = address(subject, body)
    let pasted = false
    if (!url) {
      // Too long to be handed over: it is pasted instead.
      if (!(await copy())) return
      pasted = true
      url = address(subject, t('(Paste the report here.)'))!
    }
    if (address === gmail) window.open(url, '_blank', 'noopener')
    else location.href = url
    said = pasted ? t('The report is long, so it was copied. Paste it into the email, then send it.') : t('Now send the email that opened. Until you do, we receive nothing.')
  }
</script>

<dialog class="dialog" bind:this={dialog} onclose={close} aria-labelledby="report-title">
  <h2 id="report-title">{t('Report a problem')}</h2>
  <p class="small muted">{t('The report goes by email, from your own address, so we can answer you.')}</p>
  <label for="report-message">{t('What happened, and what were you doing?')}</label>
  <textarea id="report-message" rows="5" maxlength="4000" bind:value={message}></textarea>
  <label class="report-check"><input type="checkbox" bind:checked={include} /> {t('Include technical details')}</label>
  {#if include}
    <p class="small muted">{t('They help find the cause. They never have the content or names of your notes, your account or your sign-in.')}</p>
    <details class="small">
      <summary>{t('See exactly what is sent')}</summary>
      <pre>{technical}</pre>
    </details>
  {/if}
  <p class="small muted">
    {t('If neither opens, send the report to {address} yourself.', { address: SUPPORT })}
  </p>
  <p class="small report-said" role="status">{said}</p>
  <div class="dialog-actions">
    <button class="secondary" onclick={() => dialog?.close()}>{t('Close')}</button>
    <button class="secondary" onclick={copy} disabled={!message.trim()}>{t('Copy report')}</button>
    <button class="secondary" onclick={() => email(mailto)} disabled={!message.trim()}>{t('Other email app')}</button>
    <button class="primary" onclick={() => email(gmail)} disabled={!message.trim()}>{t('Open in Gmail')}</button>
  </div>
</dialog>
