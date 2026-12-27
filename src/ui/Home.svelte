<script lang="ts">
  import { app } from '../lib/app.svelte'
  import { plural, t } from '../lib/i18n/index.svelte'
  import { noteHref } from '../lib/markdown/render'
  import { basename, dirname, stripExtension } from '../lib/vault/paths'

  let { showFolder }: { showFolder: (path: string) => void } = $props()

  const recent = $derived.by(() => {
    void app.revision
    return app.recent.map((p) => app.index?.get(p)).filter((e) => e !== undefined).slice(0, 12)
  })

  const vaults = $derived.by(() => {
    void app.revision
    return (app.index?.vaultFolders() ?? []).map((v) => app.index?.get(v)?.path ?? v).sort()
  })

  const notes = $derived.by(() => {
    void app.revision
    let n = 0
    for (const e of app.index?.entries() ?? []) if (e.kind === 'file' && /\.(md|markdown)$/i.test(e.name)) n++
    return n
  })
</script>

<svelte:head><title>XkyMD</title></svelte:head>

<section class="page">
  <h1>{app.root ? basename(app.root) : 'Dropbox'}</h1>
  <p class="muted">
    {vaults.length
      ? t('{notes} in {vaults}.', { notes: plural(notes, '{n} note', '{n} notes'), vaults: plural(vaults.length, '{n} Obsidian vault', '{n} Obsidian vaults') })
      : t('{notes}.', { notes: plural(notes, '{n} note', '{n} notes') })}
  </p>

  {#if vaults.length}
    <h2>{t('Vaults')}</h2>
    <ul class="chips">
      {#each vaults as v (v)}
        {const name = $derived(v.slice(app.root.length).replace(/^\//, '') || basename(v))}
        <!-- A vault without notes is not in the tree. -->
        <li>{#if app.index?.hasNotes(v)}<button onclick={() => showFolder(v)}>{name}</button>{:else}<span>{name}</span>{/if}</li>
      {/each}
    </ul>
  {/if}

  {#if recent.length}
    <h2>{t('Recent')}</h2>
    <ul class="results">
      {#each recent as e (e.path)}
        <li>
          <a href={noteHref(e.path)}>
            <strong>{stripExtension(e.name)}</strong>
            <span>{dirname(e.path).slice(app.root.length).replace(/^\//, '') || '/'}</span>
          </a>
        </li>
      {/each}
    </ul>
  {:else}
    <p>{t('Pick a note on the left, or search for one by name.')}</p>
  {/if}
</section>
