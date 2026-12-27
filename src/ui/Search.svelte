<script lang="ts" module>
  // The last answer, so that going back to it from a note is instant.
  let last: { asked: string; revision: number; found: Entry[] } | null = null
</script>

<script lang="ts">
  import { app } from '../lib/app.svelte'
  import { plural, t } from '../lib/i18n/index.svelte'
  import { pieces } from '../lib/find'
  import { noteHref } from '../lib/markdown/render'
  import type { Entry } from '../lib/vault/index'
  import { folderLabel, stripExtension } from '../lib/vault/paths'

  let { query }: { query: string } = $props()

  const byName = $derived.by(() => {
    void app.revision
    return app.index?.searchNames(query) ?? []
  })

  /** "#tag" looks inside notes only: names do not have tags. */
  const isTag = $derived(/^#\S+$/.test(query.trim()))

  const WAIT = 400
  let found = $state<Entry[] | null>(null)
  let problem = $state('')
  let attempt = $state(0)
  const inside = $derived(found?.filter((e) => !byName.some((n) => n.path === e.path)) ?? null)

  // Search inside notes too, once the user stops typing.
  $effect(() => {
    const asked = query.trim()
    void attempt
    found = null
    problem = ''
    if (asked.length < 2 || app.offline) return
    if (last?.asked === asked && last.revision === app.revision) {
      found = last.found
      return
    }
    // The answer may arrive after the user typed something else: drop it then.
    let active = true
    const timer = setTimeout(async () => {
      try {
        const answer = await app.source!.searchContent(asked)
        if (!active) return
        found = answer
        last = { asked, revision: app.revision, found: answer }
      } catch (e) {
        if (!active) return
        problem = t('Dropbox search did not answer. Try again in a moment.')
        console.error(e)
      }
    }, WAIT)
    return () => {
      active = false
      clearTimeout(timer)
    }
  })
</script>

<svelte:head><title>{t('Search')} · XkyMD</title></svelte:head>

{#snippet results(entries: Entry[], text?: string)}
  <ul class="results">
    {#each entries as e (e.path)}
      <li>
        <a href={noteHref(e.path, '', text)}>
          <strong>{#each pieces(stripExtension(e.name), query) as part, i (i)}{#if part.hit}<mark>{part.text}</mark>{:else}{part.text}{/if}{/each}</strong>
          <span>{folderLabel(e.path, app.root)}</span>
        </a>
      </li>
    {/each}
  </ul>
{/snippet}

<section class="page">
  <h1>{t('Search')}</h1>
  {#if !query.trim()}
    <p class="muted">{t('Type in the search box to find notes.')}</p>
  {:else}
    {#if !isTag}
      <p class="muted">
        {byName.length === 50
          ? t('First 50 notes named like “{q}”.', { q: query })
          : plural(byName.length, '{n} note named like “{q}”.', '{n} notes named like “{q}”.', { q: query })}
      </p>
      {@render results(byName)}
    {/if}

    {#if query.trim().length > 1}
      <h2>{isTag ? t('Notes that mention {tag}', { tag: query.trim() }) : t('Inside notes')}</h2>
      {#if problem}
        <p class="notice error">{problem}</p>
        <button class="secondary" onclick={() => attempt++}>{t('Try again')}</button>
      {:else if app.offline}
        <p class="muted">{t('Searching inside notes needs Dropbox, which is not answering.')}</p>
      {:else if inside === null}
        <p class="muted" role="status">{t('Searching inside notes…')}</p>
      {:else if inside.length}
        {@render results(inside, query.trim())}
      {:else}
        <p class="muted">{t('No other notes mention it. Dropbox Basic only searches file names, so this can miss notes.')}</p>
      {/if}
    {/if}
  {/if}
</section>
