<script lang="ts" module>
  // The last answer, so that going back to it from a note is instant.
  let last: { asked: string; version: string; found: Entry[] } | null = null

  /** How many results show at first, and how many more each time. */
  const NAMES = 8
  const INSIDE = 30
</script>

<script lang="ts">
  import { noteProblem } from '../lib/report'
  import { untrack } from 'svelte'
  import { app } from '../lib/app.svelte'
  import { plural, t } from '../lib/i18n/index.svelte'
  import { pieces } from '../lib/find'
  import { noteHref } from '../lib/markdown/render'
  import type { Entry } from '../lib/vault/index'
  import { folderLabel, stripExtension } from '../lib/vault/paths'
  import Loading from './Loading.svelte'

  let { query }: { query: string } = $props()

  const byName = $derived.by(() => {
    void app.revision
    return app.index?.searchNames(query) ?? []
  })

  /** "#tag" looks inside notes only: names do not have tags. */
  const isTag = $derived(/^#\S+$/.test(query.trim()))

  // Dropbox is asked less often than this browser.
  const wait = $derived(app.texts.on ? 150 : 400)
  /** Changes when the same search may find something else. */
  const version = $derived(`${app.revision} ${app.texts.on} ${app.texts.revision}`)
  let found = $state<Entry[] | null>(null)
  let problem = $state('')
  let attempt = $state(0)
  let foundFor = ''
  const inside = $derived(found?.filter((e) => !byName.some((n) => n.path === e.path)) ?? null)

  let allNames = $state(false)
  let shown = $state(INSIDE)
  let excerpts = $state<Record<string, string>>({})
  $effect(() => {
    void query
    allNames = false
    shown = INSIDE
    excerpts = {}
  })

  // The line of each note where the text is.
  $effect(() => {
    if (!app.texts.on || !inside) return
    const asked = query.trim()
    let active = true
    const list = inside.slice(0, shown)
    void (async () => {
      for (const e of list) {
        if (untrack(() => e.path in excerpts)) continue
        const line = await app.texts.excerpt(e.path, asked)
        if (!active) return
        excerpts[e.path] = line
      }
    })()
    return () => (active = false)
  })

  // Search inside notes too, once the user stops typing.
  $effect(() => {
    const asked = query.trim()
    void attempt
    const now = version
    const local = app.texts.on
    // The same search again, with more notes: keep showing what there is.
    if (asked !== foundFor) found = null
    foundFor = asked
    problem = ''
    if (asked.length < 2 || (app.offline && !local)) return
    if (last?.asked === asked && last.version === now) {
      found = last.found
      return
    }
    // The answer may arrive after the user typed something else: drop it then.
    let active = true
    const timer = setTimeout(async () => {
      try {
        const answer = await (local ? app.texts.search(asked, app.index!) : app.source!.searchContent(asked))
        if (!active) return
        found = answer
        last = { asked, version: now, found: answer }
      } catch (e) {
        if (!active) return
        problem = t('Dropbox search did not answer. Try again in a moment.')
        console.error(e)
        noteProblem(e)
      }
    }, wait)
    return () => {
      active = false
      clearTimeout(timer)
    }
  })
</script>

<svelte:head><title>{t('Search')} · XkyMD</title></svelte:head>

{#snippet marked(name: string)}{#each pieces(name, query) as part, i (i)}{#if part.hit}<mark>{part.text}</mark>{:else}{part.text}{/if}{/each}{/snippet}

{#snippet results(entries: Entry[], text?: string)}
  <ul class="results">
    {#each entries as e (e.path)}
      <li>
        <a href={noteHref(e.path, '', text)}>
          <strong>{@render marked(stripExtension(e.name))}</strong>
          {#if text && excerpts[e.path]}<span class="excerpt">{@render marked(excerpts[e.path])}</span>{/if}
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
      {@render results(allNames ? byName : byName.slice(0, NAMES))}
      {#if !allNames && byName.length > NAMES}
        <button class="secondary" onclick={() => (allNames = true)}>{t('Show all {n}', { n: byName.length })}</button>
      {/if}
    {/if}

    {#if query.trim().length > 1}
      <h2>{isTag ? t('Notes that mention {tag}', { tag: query.trim() }) : t('Inside notes')}</h2>
      {#if problem}
        <p class="notice error">{problem}</p>
        <button class="secondary" onclick={() => attempt++}>{t('Try again')}</button>
      {:else if app.offline && !app.texts.on}
        <p class="muted">{t('Searching inside notes needs Dropbox, which is not answering.')}</p>
      {:else if inside === null}
        <Loading label={t('Searching inside notes…')} />
      {:else if inside.length}
        {#if app.texts.on}
          <p class="muted">{plural(inside.length, '{n} note.', '{n} notes.')}</p>
        {/if}
        {@render results(inside.slice(0, shown), query.trim())}
        {#if inside.length > shown}
          <button class="secondary" onclick={() => (shown += INSIDE)}>{t('Show more')}</button>
        {/if}
      {:else if app.texts.on || app.demo}
        <p class="muted">{t('No other notes mention it.')}</p>
      {:else}
        <p class="muted">{t('Dropbox found no other notes. With Dropbox Basic it only searches file names.')}</p>
        <p class="muted">{t('XkyMD can download the text of your notes and search it in this browser instead. It is kept here until you sign out or turn this off in the account menu.')}</p>
        <button class="secondary" onclick={() => app.setSearchTexts(true)}>{t('Search in this browser')}</button>
      {/if}
      {#if app.texts.on && app.texts.busy}
        <p class="muted" role="status">{t('Downloading the text of your notes: {done} of {total}', { done: app.texts.done, total: app.texts.total })}</p>
      {/if}
    {/if}
  {/if}
</section>
