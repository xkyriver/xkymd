<script lang="ts">
  import { app } from '../lib/app.svelte'
  import { t } from '../lib/i18n/index.svelte'

  let { close }: { close: () => void } = $props()

  let dialog = $state<HTMLDialogElement>()
  let leaving = $state(false)
  $effect(() => dialog?.showModal())

  async function leave() {
    leaving = true
    await app.signOut()
  }
</script>

<dialog class="dialog" bind:this={dialog} onclose={close} aria-labelledby="sign-out-title">
  <h2 id="sign-out-title">{t('Sign out of Dropbox in XkyMD?')}</h2>
  <p>{t('This browser forgets the sign-in, the list of your notes and any notes it kept. That cannot be undone, but your notes stay in Dropbox and you can sign in again.')}</p>
  {#if app.texts.on}<p>{t('To search in this browser again, the text of your notes has to be downloaded again.')}</p>{/if}
  <div class="dialog-actions">
    <button class="secondary" onclick={() => dialog?.close()} disabled={leaving}>{t('Cancel')}</button>
    <button class="primary" onclick={leave} disabled={leaving}>{leaving ? t('Signing out…') : t('Sign out')}</button>
  </div>
</dialog>
