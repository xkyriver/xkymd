<script lang="ts">
  // While something loads: a spinner, and phrases that change if it takes a
  // while, so the app does not look frozen. A short wait only ever shows the
  // label, and screen readers hear that alone. Not for waits that write or
  // delete something, nor where the real progress is known.
  import { t } from '../lib/i18n/index.svelte'

  let { label }: { label: string } = $props()

  const EVERY_MS = 1500
  // None may say anything about the user's notes that could be false.
  const phrases = $derived([
    label,
    t('Sharpening the pencil…'),
    t('Looking for the other notebook…'),
    t('Reading between the lines…'),
    t('Untangling the links…'),
    t('Lining up the asterisks…'),
    t('Counting the hash signs…'),
    t('Chasing a runaway footnote…'),
    t('Deciphering the handwriting…'),
    t('Wiping off the coffee ring…'),
    t('Shaking out the eraser crumbs…'),
    t('Folding a paper plane…'),
    t('Hunting for the pen cap…'),
    t('Asking the cat to get off the notebook…'),
    t('Wondering where you left that sticky note…'),
  ])
  let index = $state(0)
  let offline = $state(false)

  $effect(() => {
    // Waiting for something else: start again from what it is.
    void label
    index = 0
    offline = false
    const timer = setInterval(() => {
      // Reading a note kept in this browser is quick, so by now it is not that.
      offline = !navigator.onLine
      // Any but the one showing.
      const pick = Math.floor(Math.random() * (phrases.length - 1))
      index = pick >= index ? pick + 1 : pick
    }, EVERY_MS)
    const lost = () => (offline = true)
    window.addEventListener('offline', lost)
    return () => {
      clearInterval(timer)
      window.removeEventListener('offline', lost)
    }
  })
</script>

{#if offline}
  <p class="notice error" role="status">{t('Could not reach Dropbox. Check your connection.')}</p>
{:else}
  <p class="waiting muted">
    <span class="spinner" aria-hidden="true"></span>
    <span class="sr-only" role="status">{label}</span>
    {#key index}<span class="phrase" aria-hidden="true">{phrases[index]}</span>{/key}
  </p>
{/if}
