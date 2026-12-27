<script lang="ts" module>
  // Open folders, shared by every level of the tree and kept between visits.
  const OPEN_KEY = 'xkymd.tree.open'
  export const openFolders = $state<Record<string, boolean>>(JSON.parse(localStorage.getItem(OPEN_KEY) ?? '{}'))

  export function setOpen(key: string, open: boolean): void {
    if (open) openFolders[key] = true
    else delete openFolders[key]
    localStorage.setItem(OPEN_KEY, JSON.stringify(openFolders))
  }

  export function foldFolders(): void {
    for (const key of Object.keys(openFolders)) delete openFolders[key]
    localStorage.removeItem(OPEN_KEY)
  }
</script>

<script lang="ts">
  import { app } from '../lib/app.svelte'
  import { noteHref } from '../lib/markdown/render'
  import { isMarkdown, lower, stripExtension } from '../lib/vault/paths'
  import Self from './Tree.svelte'

  let { dir, current, depth = 0 }: { dir: string; current: string; depth?: number } = $props()

  const items = $derived.by(() => {
    void app.revision
    return (app.index?.children(dir) ?? []).filter((e) => (e.kind === 'folder' ? app.index!.hasNotes(e.path) : isMarkdown(e.name)))
  })
</script>

<ul class={['tree', { nested: depth > 0 }]}>
  {#each items as entry (entry.path)}
    {const key = $derived(lower(entry.path))}
    {#if entry.kind === 'folder'}
      {const open = $derived(!!openFolders[key])}
      <li>
        <button
          class={['row folder', { vault: app.index?.isVault(entry.path) }]}
          data-folder={key}
          aria-expanded={open}
          onclick={() => setOpen(key, !open)}
        >
          <span class="chevron" aria-hidden="true"></span>
          <span class="label" title={entry.name}>{entry.name}</span>
        </button>
        {#if open}
          <Self dir={entry.path} {current} depth={depth + 1} />
        {/if}
      </li>
    {:else}
      <li>
        <a class={['row note', { current: key === lower(current) }]} aria-current={key === lower(current) ? 'page' : undefined} href={noteHref(entry.path)}>
          <span class="label" title={stripExtension(entry.name)}>{stripExtension(entry.name)}</span>
        </a>
      </li>
    {/if}
  {/each}
</ul>
