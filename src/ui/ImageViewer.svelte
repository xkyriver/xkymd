<script lang="ts">
  // Full-screen view of one image from a note, with zoom and pan.
  //
  // Zooming here never zooms the page: wheel and pinch are taken by the
  // viewer (non-passive listeners, touch-action: none), so the browser's own
  // page zoom stays as it was. Scale 1 is the image fitted to the screen.

  import { onMount, tick } from 'svelte'
  import { t } from '../lib/i18n/index.svelte'

  let { src, name, onclose }: { src: string; name: string; onclose: () => void } = $props()

  const MAX = 10
  const STEP = 1.5

  let scale = $state(1)
  let x = $state(0)
  let y = $state(0)
  let stage = $state<HTMLDivElement>()
  let img = $state<HTMLImageElement>()
  let closeButton = $state<HTMLButtonElement>()

  const percent = $derived(Math.round(scale * 100))
  // A drawing has no pixels to lose: show it as large as the screen allows.
  const vector = $derived(/\.svg$/i.test(name))

  /** Keeps the image from being dragged out of sight. */
  function clamp() {
    if (!stage || !img) return
    const maxX = Math.max(0, (img.clientWidth * scale - stage.clientWidth) / 2)
    const maxY = Math.max(0, (img.clientHeight * scale - stage.clientHeight) / 2)
    x = Math.min(maxX, Math.max(-maxX, x))
    y = Math.min(maxY, Math.max(-maxY, y))
  }

  /** Point on screen, relative to the stage's centre. */
  function fromCentre(clientX: number, clientY: number): [number, number] {
    const r = stage!.getBoundingClientRect()
    return [clientX - r.left - r.width / 2, clientY - r.top - r.height / 2]
  }

  /** Zooms to `next`, keeping the point (px, py) from the centre where it is. */
  function zoomTo(next: number, px = 0, py = 0) {
    next = Math.min(MAX, Math.max(1, next))
    x = px - ((px - x) * next) / scale
    y = py - ((py - y) * next) / scale
    scale = next
    if (scale === 1) x = y = 0
    clamp()
  }

  function fit() {
    scale = 1
    x = y = 0
  }

  // Wheel: the listener must not be passive, or the page would zoom (Ctrl+wheel)
  // or scroll behind the viewer.
  $effect(() => {
    const el = stage
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const [px, py] = fromCentre(e.clientX, e.clientY)
      // Trackpad pinch arrives as Ctrl+wheel with small steps.
      zoomTo(scale * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), px, py)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  })

  // Drag to pan, two fingers to pinch.
  const pointers = new Map<number, { x: number; y: number }>()
  let moved = 0
  let pinch: { distance: number; scale: number } | null = null

  function distance(): number {
    const [a, b] = [...pointers.values()]
    return Math.hypot(a.x - b.x, a.y - b.y)
  }

  function onpointerdown(e: PointerEvent) {
    if ((e.target as HTMLElement).closest('.viewer-bar')) return
    try {
      stage!.setPointerCapture(e.pointerId)
    } catch {
      // the pointer is already gone; follow it without capture
    }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.size === 1) moved = 0
    if (pointers.size === 2) pinch = { distance: distance(), scale }
  }

  function onpointermove(e: PointerEvent) {
    const last = pointers.get(e.pointerId)
    if (!last) return
    const dx = e.clientX - last.x
    const dy = e.clientY - last.y
    moved += Math.abs(dx) + Math.abs(dy)
    if (pointers.size === 2 && pinch) {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      const [a, b] = [...pointers.values()]
      const [px, py] = fromCentre((a.x + b.x) / 2, (a.y + b.y) / 2)
      // Both fingers moving together also pans.
      x += dx / 2
      y += dy / 2
      zoomTo((pinch.scale * distance()) / pinch.distance, px, py)
      return
    }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (scale > 1) {
      x += dx
      y += dy
      clamp()
    }
  }

  function onpointerup(e: PointerEvent) {
    pointers.delete(e.pointerId)
    if (pointers.size < 2) pinch = null
  }

  // A click on the dark area around the image closes; a drag does not.
  function onstageclick(e: MouseEvent) {
    if (moved > 6) return
    if (e.target === stage) onclose()
  }

  function ondblclick(e: MouseEvent) {
    const [px, py] = fromCentre(e.clientX, e.clientY)
    if (scale > 1) fit()
    else zoomTo(2.5, px, py)
  }

  function onkeydown(e: KeyboardEvent) {
    if (e.key === 'Escape') onclose()
    else if (e.key === '+' || e.key === '=') zoomTo(scale * STEP)
    else if (e.key === '-' || e.key === '_') zoomTo(scale / STEP)
    else if (e.key === '0') fit()
    else return
    // Also keeps Ctrl+plus/minus/0 from zooming the page while the image is open.
    e.preventDefault()
  }

  onMount(() => {
    const previous = document.activeElement as HTMLElement | null
    const overflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    tick().then(() => closeButton?.focus())
    return () => {
      document.documentElement.style.overflow = overflow
      previous?.focus()
    }
  })
</script>

<svelte:window {onkeydown} onresize={clamp} />

<div class="viewer" role="dialog" aria-modal="true" aria-label={name}>
  <div class="viewer-bar">
    <span class="viewer-name" title={name}>{name}</span>
    <button type="button" onclick={() => zoomTo(scale / STEP)} disabled={scale <= 1} aria-label={t('Zoom out')} title={t('Zoom out')}>−</button>
    <span class="viewer-zoom" aria-live="polite">{percent}%</span>
    <button type="button" onclick={() => zoomTo(scale * STEP)} disabled={scale >= MAX} aria-label={t('Zoom in')} title={t('Zoom in')}>+</button>
    <button type="button" onclick={fit} disabled={scale === 1} title={t('Fit to screen')}>{t('Fit')}</button>
    <button type="button" class="viewer-close" bind:this={closeButton} onclick={onclose} aria-label={t('Close image')} title={t('Close image')}>×</button>
  </div>
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div
    class={['viewer-stage', { zoomed: scale > 1 }]}
    bind:this={stage}
    {onpointerdown}
    {onpointermove}
    {onpointerup}
    onpointercancel={onpointerup}
    onclick={onstageclick}
    {ondblclick}
  >
    <img
      {src}
      alt={name}
      class={{ vector }}
      bind:this={img}
      draggable="false"
      style:transform={`translate(${x}px, ${y}px) scale(${scale})`}
    />
  </div>
</div>

<style>
  .viewer {
    position: fixed;
    inset: 0;
    z-index: 100;
    display: flex;
    flex-direction: column;
    background: rgb(4 6 12 / 94%);
    color: #e7ebf1;
    overscroll-behavior: contain;
  }

  .viewer-bar {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.5rem 0.75rem;
    background: rgb(0 0 0 / 35%);
  }

  .viewer-name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 0.875rem;
    color: #b9c0cc;
  }

  .viewer-zoom {
    min-width: 3.5em;
    text-align: center;
    font-size: 0.8125rem;
    font-variant-numeric: tabular-nums;
  }

  .viewer-bar button {
    min-width: 2.2rem;
    height: 2.2rem;
    padding: 0 0.6rem;
    border: 1px solid rgb(255 255 255 / 16%);
    border-radius: 8px;
    background: rgb(255 255 255 / 6%);
    color: inherit;
    font-size: 1rem;
    line-height: 1;
    cursor: pointer;
  }

  .viewer-bar button:hover:not(:disabled) {
    background: rgb(255 255 255 / 14%);
  }

  .viewer-bar button:disabled {
    opacity: 0.4;
    cursor: default;
  }

  .viewer-close {
    font-size: 1.4rem !important;
  }

  .viewer-stage {
    flex: 1;
    min-height: 0;
    display: grid;
    place-items: center;
    overflow: hidden;
    /* Pinch and drag belong to the viewer, not to the page. */
    touch-action: none;
    cursor: zoom-in;
  }

  .viewer-stage.zoomed {
    cursor: grab;
  }

  .viewer-stage.zoomed:active {
    cursor: grabbing;
  }

  .viewer-stage img {
    max-width: calc(100vw - 2rem);
    max-height: calc(100dvh - 5rem);
    object-fit: contain;
    transform-origin: center;
    user-select: none;
    -webkit-user-drag: none;
    /* Transparent images (diagrams) stay readable on the dark backdrop. */
    background: #fff;
    border-radius: 4px;
  }

  .viewer-stage img.vector {
    width: calc(100vw - 2rem);
    height: calc(100dvh - 5rem);
    background: none;
  }
</style>
