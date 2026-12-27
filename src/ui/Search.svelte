<script lang="ts">
  import { app } from '../lib/app.svelte'
  import { plural, t } from '../lib/i18n/index.svelte'
  import { noteHref } from '../lib/markdown/render'
  import type { Entry } from '../lib/vault/index'
  import { dirname, stripExtension } from '../lib/vault/paths'

  let { query }: { query: string } = $props()

  const byName = $derived.by(() => {
    void app.revision
    return app.index?.searchNames(query) ?? []
  })

  let inside = $state<Entry[] | null>(null)
  let searching = $state(false)
  let problem = $state('')

  $effect(() => {
    void query
    inside = null
    problem = ''
    searching = false
  })

  async function searchInside() {
    // The answer may arrive after the user typed something else: drop it then.
    const asked = query
    searching = true
    problem = ''
    try {
      const found = await app.source!.searchContent(asked)
      if (asked !== query) return
      inside = found.filter((e) => !byName.some((n) => n.path === e.path))
    } catch (e) {
      if (asked !== query) return
      problem = t('Dropbox search did not answer. Try again in a moment.')
      console.error(e)
    } finally {
      if (asked === query) searching = false
    }
  }

  function folderOf(e: Entry): string {
    return dirname(e.path).slice(app.root.length).replace(/^\//, '') || '/'
  }
</script>

<svelte:head><title>{t('Search')} · XkyMD</title></svelte:head>

<section class="page">
  <h1>{t('Search')}</h1>
  {#if !query.trim()}
    <p class="muted">{t('Type in the search box to find notes by name.')}</p>
  {:else}
    <p class="muted">
      {byName.length === 50
        ? t('First 50 notes named like “{q}”.', { q: query })
        : plural(byName.length, '{n} note named like “{q}”.', '{n} notes named like “{q}”.', { q: query })}
    </p>
    <ul class="results">
      {#each byName as e (e.path)}
        <li><a href={noteHref(e.path)}><strong>{stripExtension(e.name)}</strong><span>{folderOf(e)}</span></a></li>
      {/each}
    </ul>

    {#if inside === null}
      <button class="secondary" onclick={searchInside} disabled={searching}>
        {searching ? t('Searching inside notes…') : t('Search inside notes')}
      </button>
    {:else}
      <h2>{t('Inside notes')}</h2>
      {#if inside.length}
        <ul class="results">
          {#each inside as e (e.path)}
            <li><a href={noteHref(e.path)}><strong>{stripExtension(e.name)}</strong><span>{folderOf(e)}</span></a></li>
          {/each}
        </ul>
      {:else}
        <p class="muted">{t('No other notes mention it. Dropbox Basic only searches file names, so this can miss notes.')}</p>
      {/if}
    {/if}
    {#if problem}<p class="notice error">{problem}</p>{/if}
  {/if}
</section>
