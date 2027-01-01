<script lang="ts">
  import { i18n, t } from '../lib/i18n/index.svelte'
  import { NEWS, type News } from '../lib/news'

  // `only`: opened from the notice after an update, with what was not seen yet.
  let { only = null, close }: { only?: News[] | null; close: () => void } = $props()

  let all = $state(false)
  const list = $derived(all || !only ? NEWS : only)

  let dialog = $state<HTMLDialogElement>()
  let title = $state<HTMLElement>()
  $effect(() => {
    dialog?.showModal()
    // Otherwise the focus goes to a button at the end, and the list opens there.
    title?.focus()
  })

  function showAll() {
    all = true
    dialog?.scrollTo(0, 0)
    title?.focus()
  }
</script>

<dialog class="dialog" bind:this={dialog} onclose={close} aria-labelledby="news-title">
  <h2 id="news-title" tabindex="-1" bind:this={title}>{t('What’s new')}</h2>
  {#each list as n (n.version)}
    <section class="news">
      <h3>{n.version} <span class="muted small">{n.date}</span></h3>
      <ul>
        {#each n.items as item (item.en)}<li>{item[i18n.lang]}</li>{/each}
      </ul>
    </section>
  {/each}
  {#if list !== NEWS}<p><button class="link" onclick={showAll}>{t('See all')}</button></p>{/if}
  <div class="dialog-actions">
    <button class="primary" onclick={() => dialog?.close()}>{t('Close')}</button>
  </div>
</dialog>
