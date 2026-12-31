<script lang="ts">
  import { i18n, t } from '../lib/i18n/index.svelte'

  let { report }: { report: () => void } = $props()

  const pages = $derived(i18n.lang === 'pt-PT' ? '/pt' : '')
</script>

<!-- The same in every XKYRIVER app (docs/DECISIONS.md). -->
<footer class="app-footer">
  <span>XkyMD v{__APP_VERSION__} by <span class="credit">xkyriver</span> on xion</span>
  <nav aria-label={t('About XkyMD')}>
    <button class="link" onclick={report}>{t('Report a problem')}</button>
    <a href="{pages}/privacy/">{t('Privacy')}</a>
    <a href="{pages}/terms/">{t('Terms')}</a>
    <a href="https://github.com/xkyriver/xkymd" target="_blank" rel="noopener noreferrer">{t('Source code')}</a>
  </nav>
</footer>
