<script lang="ts">
  // One line of a group in the account menu: an icon, a name and how it is
  // set. It has a control (`children`), opens something (`open` or `href`,
  // with an arrow), does something (`act`), or only informs.
  import type { Snippet } from 'svelte'
  import Icon, { type IconName } from './Icon.svelte'

  let {
    icon,
    label,
    state = '',
    warn = false,
    control,
    open,
    act,
    disabled = false,
    href,
    external = false,
    children,
  }: {
    icon: IconName
    label: string
    state?: string
    /** The state is a problem to look at. */
    warn?: boolean
    /** The id of the control in `children`, described by `<id>-state`. */
    control?: string
    open?: () => void
    act?: () => void
    disabled?: boolean
    href?: string
    external?: boolean
    children?: Snippet
  } = $props()
</script>

{#snippet text()}
  <Icon name={icon} />
  <span class="row-text">
    {#if control}<label for={control}>{label}</label>{:else}<span>{label}</span>{/if}
    {#if state}<span class={['row-state', { warn }]} id={control && `${control}-state`}>{#if warn}<span aria-hidden="true">!&nbsp;</span>{/if}{state}</span>{/if}
  </span>
{/snippet}

{#if href}
  <a class="line" {href} target={external ? '_blank' : undefined} rel={external ? 'noopener noreferrer' : undefined}>{@render text()}<Icon name="next" size={18} /></a>
{:else if open || act}
  <button class="line" onclick={open ?? act} {disabled}>{@render text()}{#if open}<Icon name="next" size={18} />{/if}</button>
{:else}
  <div class="line">{@render text()}{@render children?.()}</div>
{/if}
