<script lang="ts" module>
  import { ImageMemory, whenNear } from '../lib/images'

  // Notes already read in this tab, by path, so going back is instant.
  // A newer revision in the index makes the copy stale.
  const texts = new Map<string, { rev?: string; text: string }>()

  const images = new ImageMemory((path) => app.read(path))

  /** Reads a note embedded in another one. */
  async function readEmbedded(path: string): Promise<string> {
    const rev = app.index?.get(path)?.rev
    const cached = texts.get(lower(path))
    if (cached && (!rev || cached.rev === rev)) return cached.text
    const file = await app.read(path)
    const text = await file.blob.text()
    texts.set(lower(path), { rev: file.rev, text })
    return text
  }
</script>

<script lang="ts">
  import { untrack } from 'svelte'
  import { app } from '../lib/app.svelte'
  import { findIn, mark } from '../lib/find'
  import { locale, t } from '../lib/i18n/index.svelte'
  import { enhance, sanitize } from '../lib/markdown/dom'
  import { expandEmbeds } from '../lib/markdown/embed'
  import { clipCode, copyCode, foldSections, openIds, openTo, restoreOpen, showLevel } from '../lib/markdown/fold'
  import { isLongNote, loadFolds, loadPropertiesOpen, saveFolds, savePropertiesOpen } from '../lib/settings'
  import { noteHref, render, searchHref, type Rendered } from '../lib/markdown/render'
  import { blocksOf, keepPlace } from '../lib/place'
  import { SourceError } from '../lib/source'
  import { tagsOf } from '../lib/texts.svelte'
  import { dirname, imageBlob, lower, stripExtension } from '../lib/vault/paths'
  import ImageViewer from './ImageViewer.svelte'
  import Loading from './Loading.svelte'
  import { openFolders, setOpen } from './Tree.svelte'

  let { path, heading, query, showFolder }: { path: string; heading: string; query: string; showFolder: (path: string) => void } = $props()

  let text = $state<string | null>(null)
  let problem = $state('')
  let body = $state<HTMLElement>()
  /** How deep the note's foldable sections go; 0 hides the fold toolbar. */
  let depth = $state(0)
  let propertiesOpen = $state(loadPropertiesOpen())
  /** The outline opened from the bar, where there is no room beside the note. */
  let tocOpen = $state(false)
  let tocHeight = $state(0)
  let bar = $state<HTMLElement>()
  let aside = $state<HTMLElement>()
  /** Id of the heading being read, for the outline. */
  let section = $state('')
  /** The image open in the full-screen viewer, if any. */
  let viewing = $state<{ src: string; name: string } | null>(null)
  const levels = $derived(Array.from({ length: Math.min(depth, 4) - 1 }, (_, i) => i + 2))

  const entry = $derived.by(() => {
    void app.revision
    return app.index?.get(path)
  })
  const noteKey = $derived(lower(entry?.path ?? path))

  const rendered: Rendered | null = $derived.by(() => {
    void app.revision
    if (text === null || !app.index) return null
    return render(text, { from: entry?.path ?? path, index: app.index })
  })
  const html = $derived(rendered ? sanitize(rendered.html) : '')
  /** Notes that do not start with a title show their name instead. */
  const untitled = $derived(text !== null && !/^\s*<h1[\s>]/.test(html))
  /** What a reading position refers to. */
  let blocks: HTMLElement[] = []
  const toc = $derived(rendered?.headings.filter((h) => h.level <= 3) ?? [])

  const crumbs = $derived.by(() => {
    const shown = (entry?.path ?? path).slice(app.root.length).split('/').filter(Boolean)
    return shown.slice(0, -1).map((name, i) => ({ name, path: `${app.root}/${shown.slice(0, i + 1).join('/')}` }))
  })
  const title = $derived(stripExtension((entry?.path ?? path).split('/').pop() ?? ''))
  const modified = $derived(entry?.modified ? new Date(entry.modified).toLocaleString(locale(), { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '')
  const dropboxUrl = $derived(
    app.demo ? '' : `https://www.dropbox.com/home${encodeURI(dirname(entry?.path ?? path))}?preview=${encodeURIComponent(title)}.md`,
  )

  // Load the note when the path changes or Dropbox has a newer revision.
  $effect(() => {
    const p = path
    const rev = entry?.rev
    // Try again once Dropbox answers.
    void app.offline
    const cached = texts.get(lower(p))
    problem = ''
    viewing = null
    tocOpen = false
    if (cached && (!rev || cached.rev === rev)) {
      text = cached.text
    } else {
      if (!cached) text = null
      app
        .read(p)
        .then(async (file) => ({ rev: file.rev, text: await file.blob.text() }))
        .then(({ rev, text: t }) => {
          texts.set(lower(p), { rev, text: t })
          if (p === path) text = t
        })
        .catch((e) => {
          if (p !== path) return
          if (e instanceof SourceError && e.kind === 'signed-out') app.fail(e)
          problem = e instanceof SourceError ? e.message : t('This note could not be opened.')
          console.error(e)
        })
    }
    untrack(() => {
      app.remember(entry?.path ?? p)
      // Show where the note is in the tree.
      for (let d = dirname(p); d.length > app.root.length; d = dirname(d)) if (!openFolders[lower(d)]) setOpen(lower(d), true)
    })
  })

  // After each render: callouts and tasks, folding, then images and embedded
  // notes from Dropbox.
  $effect(() => {
    if (!body || !html) return
    body.innerHTML = html
    enhance(body)
    clipCode(body)
    copyCode(body)
    blocks = blocksOf(body)
    const el = body
    untrack(() => {
      depth = foldSections(el)
      const saved = loadFolds(noteKey)
      if (saved) restoreOpen(el, saved)
      else if (app.foldMode === 'always' || (app.foldMode === 'long' && isLongNote(text ?? ''))) showLevel(el, 1)
    })
    let active = true
    const urls: string[] = []
    const imageOf = (img: HTMLImageElement) => {
      const path = img.dataset.path!
      return images.get(path, untrack(() => app.index?.get(path)?.rev))
    }
    const near = whenNear(body.closest('main'), (img) => {
      imageOf(img)
        .then((blob) => {
          if (!active) return
          const url = URL.createObjectURL(imageBlob(blob, img.dataset.path!))
          urls.push(url)
          img.src = url
        })
        .catch(() => img.classList.add('missing'))
    })
    const loadImages = async (root: HTMLElement) => {
      // Images open in the viewer, from the keyboard too.
      for (const img of root.querySelectorAll('img')) if (!img.closest('a')) img.tabIndex = 0
      const found = [...root.querySelectorAll<HTMLImageElement>('img[data-path]')]
      found.forEach(near.watch)
      // To read the note offline, the images the user did not reach are needed
      // too: fetch them one by one, behind the ones on screen.
      for (const img of found) {
        if (!active || !app.keepOffline || app.offline || app.demo) return
        await imageOf(img).catch(() => {})
      }
    }
    untrack(() => {
      void loadImages(el)
      void expandEmbeds(el, {
        from: entry?.path ?? path,
        index: app.index!,
        read: readEmbedded,
        active: () => active,
        shown: (part) => {
          clipCode(part)
          copyCode(part)
          void loadImages(part)
          if (query) mark(findIn(el, query))
        },
      })
    })
    return () => {
      active = false
      near.stop()
      urls.forEach((u) => URL.revokeObjectURL(u))
    }
  })

  // What was read before the user turned offline reading on is only in memory:
  // read it again, starting with what this note shows, so that it is kept.
  let keeping = untrack(() => app.keepOffline)
  $effect(() => {
    const turnedOn = app.keepOffline && !keeping
    keeping = app.keepOffline
    if (turnedOn) untrack(keepShown)
  })

  async function keepShown() {
    texts.clear()
    images.clear()
    const shown = [...(body?.querySelectorAll<HTMLElement>('[data-path], [data-embed]') ?? [])]
    for (const file of new Set(shown.map((el) => el.dataset.path ?? el.dataset.embed!))) {
      if (!app.keepOffline || app.demo) return
      await app.read(file).catch(() => {})
    }
  }

  // Go back to where the user was in this note, else to the heading in the
  // address, else to what was searched for, else to the top.
  $effect(() => {
    void path
    if (!body || !html) return
    const main = body.closest('main')!
    const target = heading ? body.ownerDocument.getElementById(heading) : null
    if (target) openTo(target)
    const found = query ? findIn(body, query) : []
    mark(found)
    for (const range of found) openTo(range.startContainer.parentElement!)
    if (found.length) reveal(found[0])
    const start = target ? () => target.scrollIntoView() : found.length ? () => showRange(main, found[0]) : null
    const stop = keepPlace(main, body, blocks, start)
    return () => {
      stop()
      mark([])
    }
  })

  /** Opens the callout or long code block that hides the range. */
  function reveal(range: Range) {
    const el = range.startContainer.parentElement!
    el.closest('.callout.folded')?.classList.remove('folded')
    if (el.closest('pre.clipped')) el.closest('.code-block')?.parentElement?.querySelector<HTMLElement>(':scope > .code-block:has(.clipped) + .code-more')?.click()
  }

  function showRange(main: HTMLElement, range: Range) {
    const r = range.getBoundingClientRect()
    // Gone when an embedded note took its place.
    if (r.height) main.scrollTop += r.top - main.getBoundingClientRect().top - main.clientHeight / 3
  }

  // Follow the section being read in the outline.
  $effect(() => {
    if (!body || !html || toc.length < 3) return
    const main = body.closest('main')!
    const el = body
    let frame = 0
    const look = () => {
      frame = 0
      section = currentSection(main, el)
    }
    const later = () => (frame ||= requestAnimationFrame(look))
    main.addEventListener('scroll', later, { passive: true })
    // Folding moves the headings; "toggle" does not bubble.
    el.addEventListener('toggle', later, true)
    later()
    return () => {
      cancelAnimationFrame(frame)
      main.removeEventListener('scroll', later)
      el.removeEventListener('toggle', later, true)
    }
  })

  function currentSection(main: HTMLElement, note: HTMLElement): string {
    const box = main.getBoundingClientRect()
    const shown = toc.flatMap((h) => {
      const r = note.querySelector(`#${CSS.escape(h.id)}`)?.getBoundingClientRect()
      return r?.height ? [{ id: h.id, top: r.top - box.top }] : []
    })
    // The last sections may be too short to reach the top of the screen.
    if (main.scrollTop > 0 && main.scrollTop + main.clientHeight >= main.scrollHeight - 2) {
      const visible = shown.filter((h) => h.top < box.height)
      return (visible.find((h) => h.id === heading && h.top >= 0) ?? visible.at(-1))?.id ?? ''
    }
    // Below the bar, where a heading chosen in the outline stops.
    return shown.findLast((h) => h.top <= 80)?.id ?? ''
  }

  // Keep the current section in view in a long outline.
  $effect(() => {
    void section
    for (const box of [aside, tocOpen ? bar?.querySelector<HTMLElement>('.toc-panel') : null]) {
      const row = box?.querySelector('[aria-current]')?.getBoundingClientRect()
      if (!box || !row) continue
      const r = box.getBoundingClientRect()
      if (row.top < r.top || row.bottom > r.bottom) box.scrollTop += row.top - r.top - r.height / 2
    }
  })

  /** Remembers the open sections once the user has folded or unfolded something. */
  function remember() {
    if (body) saveFolds(noteKey, openIds(body))
  }

  function level(n: number) {
    if (!body) return
    showLevel(body, n)
    remember()
    body.closest('main')?.scrollTo({ top: 0 })
  }

  /** Opens a note image in the viewer (not one inside a link: the link wins). */
  function view(target: HTMLElement): boolean {
    if (!(target instanceof HTMLImageElement) || !target.naturalWidth || target.closest('a')) return false
    const name = target.dataset.path?.split('/').pop() || target.alt || t('Image')
    viewing = { src: target.currentSrc, name }
    return true
  }

  function onkeydown(event: KeyboardEvent) {
    if ((event.key === 'Enter' || event.key === ' ') && view(event.target as HTMLElement)) event.preventDefault()
  }

  async function onclick(event: MouseEvent) {
    const target = event.target as HTMLElement
    if (view(target)) return
    const a = target.closest('a')
    if (!a) {
      // A section was folded or unfolded: the browser does it after this handler.
      if (target.closest('summary')?.parentElement?.classList.contains('fold')) setTimeout(remember)
      return
    }
    if (a.dataset.file) {
      event.preventDefault()
      try {
        window.open(await app.source!.link(a.dataset.file), '_blank', 'noopener')
      } catch (e) {
        problem = e instanceof SourceError ? e.message : t('That file could not be opened.')
      }
    } else {
      goAgain(event, a)
    }
  }

  /** A link to the address already shown: hashchange will not fire, so scroll here. */
  function goAgain(event: MouseEvent, a: HTMLAnchorElement) {
    const href = a.getAttribute('href')
    if (!href?.startsWith('#/view?') || href !== location.hash) return
    event.preventDefault()
    const el = heading ? body?.ownerDocument.getElementById(heading) : null
    if (el) {
      openTo(el)
      el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    }
  }

  function toggleToc() {
    tocOpen = !tocOpen
    // Down to the bottom of the screen: the bar is lower before the note is scrolled.
    tocHeight = Math.max(200, window.innerHeight - bar!.getBoundingClientRect().bottom - 16)
  }

  function pickHeading(event: MouseEvent) {
    goAgain(event, event.currentTarget as HTMLAnchorElement)
    tocOpen = false
  }

  function pickLevel(event: Event) {
    const select = event.currentTarget as HTMLSelectElement
    level(Number(select.value))
    // It is a menu, not a setting: ready for the next choice.
    select.value = ''
  }

  function toggleProperties(event: Event) {
    event.preventDefault()
    propertiesOpen = !propertiesOpen
    savePropertiesOpen(propertiesOpen)
  }

  function onPointerDown(event: PointerEvent) {
    if (tocOpen && !(event.target as Element).closest('.toc-panel, .toc-toggle')) tocOpen = false
  }

  function onWindowKey(event: KeyboardEvent) {
    if (event.key !== 'Escape' || !tocOpen) return
    tocOpen = false
    bar?.querySelector<HTMLElement>('.toc-toggle')?.focus()
  }
</script>

<svelte:head><title>{title} · XkyMD</title></svelte:head>

{#snippet outline()}
  <ul class="outline">
    {#each toc as h (h.id)}
      <li class="level-{h.level}"><a href={noteHref(entry?.path ?? path, h.id)} aria-current={h.id === section ? 'location' : undefined} onclick={pickHeading}>{h.text}</a></li>
    {/each}
  </ul>
{/snippet}

<svelte:window onpointerdowncapture={onPointerDown} onkeydown={onWindowKey} />

<div class="note-layout">
  <article class="note">
    <header class="note-head">
      {#if crumbs.length}
        <nav class="crumbs" aria-label={t('Folder')}>
          {#each crumbs as c (c.path)}<span><button type="button" class="link" title={t('Show in the folders')} onclick={() => showFolder(c.path)}>{c.name}</button></span>{/each}
        </nav>
      {/if}
      <div class="meta">
        {#if modified}<span>{t('Changed {date}', { date: modified })}</span>{/if}
        {#if dropboxUrl}<a href={dropboxUrl} target="_blank" rel="noopener noreferrer">{t('Open in Dropbox')}</a>{/if}
      </div>
    </header>

    {#if problem}
      <p class="notice error">{problem}</p>
    {/if}

    {#if untitled && !problem}<h1 class="note-title">{title}</h1>{/if}

    {#if rendered?.properties.length}
      <details class="properties" open={propertiesOpen}>
        <summary onclick={toggleProperties}>
          <span>{t('Properties')}</span>
          {#if !propertiesOpen}<span class="preview">{rendered.properties.map(([, value]) => value).join(' · ')}</span>{/if}
        </summary>
        <dl>
          {#each rendered.properties as [key, value] (key)}
            <dt>{key}</dt>
            <dd>{#if /^tags?$/i.test(key)}{#each tagsOf(value) as tag (tag)}<a class="tag" href={searchHref(tag)}>{tag}</a>{/each}{:else if /^https?:\/\//.test(value)}<a href={value} target="_blank" rel="noopener noreferrer">{value}</a>{:else}{value}{/if}</dd>
          {/each}
        </dl>
      </details>
    {/if}

    {#if depth > 0 || toc.length > 2}
      <div class={['note-bar', { 'only-toc': !depth }]} bind:this={bar}>
        {#if depth > 0}
          <div class="fold-bar" role="toolbar" aria-label={t('Folding')}>
            <button type="button" title={t('Fold all')} onclick={() => level(1)}>{t('Fold')}</button>
            <button type="button" title={t('Unfold all')} onclick={() => level(Infinity)}>{t('Unfold')}</button>
            {#each levels as n (n)}
              <button type="button" class="wide" onclick={() => level(n)}>{t('Level {n}', { n })}</button>
            {/each}
            {#if levels.length}
              <select class="narrow" aria-label={t('Fold to a level')} value="" onchange={pickLevel}>
                <option value="" disabled hidden>{t('Level')}</option>
                {#each levels as n (n)}<option value={n}>{t('Level {n}', { n })}</option>{/each}
              </select>
            {/if}
          </div>
        {/if}
        {#if toc.length > 2}
          <button type="button" class="toc-toggle" aria-expanded={tocOpen} onclick={toggleToc}>{t('Contents')}</button>
          {#if tocOpen}
            <nav class="toc-panel" style:max-height="{tocHeight}px" aria-label={t('On this page')}>{@render outline()}</nav>
          {/if}
        {/if}
      </div>
    {/if}

    {#if text === null && !problem}
      <div class="loading"><Loading label={t('Opening {title}…', { title })} /></div>
    {/if}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="markdown" bind:this={body} {onclick} {onkeydown}></div>
  </article>

  {#if toc.length > 2}
    <aside class="toc" bind:this={aside} aria-label={t('On this page')}>
      <p class="toc-title">{t('On this page')}</p>
      {@render outline()}
    </aside>
  {/if}
</div>

{#if viewing}
  <ImageViewer src={viewing.src} name={viewing.name} onclose={() => (viewing = null)} />
{/if}
