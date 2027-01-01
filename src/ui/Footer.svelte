<script lang="ts">
  import { t } from '../lib/i18n/index.svelte'

  // `about`: where there is no account menu, the signature opens it.
  let { about }: { about?: () => void } = $props()
</script>

<!-- The same in every XKYRIVER app (docs/DECISIONS.md). -->
{#snippet signature()}XkyMD v{__APP_VERSION__} by <span class="credit">xkyriver</span> on xion{/snippet}

<footer class="app-footer">
  {#if about}
    <button onclick={about} aria-haspopup="dialog" title={t('About')}>{@render signature()}</button>
  {:else}
    <span>{@render signature()}</span>
  {/if}
</footer>
