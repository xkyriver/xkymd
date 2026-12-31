<script lang="ts">
  import { i18n, t } from '../lib/i18n/index.svelte'
  import { NEWS, type News } from '../lib/news'

  let { unseen, close }: { unseen: News[]; close: () => void } = $props()

  let dialog = $state<HTMLDialogElement>()
  let title = $state<HTMLElement>()
  $effect(() => {
    dialog?.showModal()
    // Otherwise the focus goes to the button at the end, and the list opens there.
    title?.focus()
  })
</script>

<dialog class="dialog" bind:this={dialog} onclose={close} aria-labelledby="news-title">
  <h2 id="news-title" tabindex="-1" bind:this={title}>{t('What’s new')}</h2>
  {#each NEWS as n (n.version)}
    <section class="news">
      <h3>{n.version} <span class="muted small">{n.date}</span>{#if unseen.includes(n)}<span class="news-new">{t('New')}</span>{/if}</h3>
      <ul>
        {#each n.items as item (item.en)}<li>{item[i18n.lang]}</li>{/each}
      </ul>
    </section>
  {/each}
  <div class="dialog-actions">
    <button class="primary" onclick={() => dialog?.close()}>{t('Close')}</button>
  </div>
</dialog>
