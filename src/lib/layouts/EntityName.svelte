<script lang="ts">
	/**
	 * A sentence that contains a company / person name set by someone else ("You are acting in {tenant}").
	 * The name is isolated in `<bdi>` (a bidi control character in it cannot reorder the rest of the
	 * sentence), wraps at any point (an inline-block: `line-clamp` would turn it into a block and break the
	 * sentence apart; the full text stays in `title`).
	 * Rendered as text only, never as markup.
	 *
	 * `heading`: the name is the page's `<h1>`, kept inside the sentence (the tenant-context banner heading the
	 * company scope tree). The caller then puts the sentence in an element that may hold a heading (a `div`, not a
	 * `span` or a `p`).
	 */
	import { _ } from 'svelte-i18n';

	type Props = {
		/** an i18n key whose message has one `{tenant}` placeholder */
		messageKey: string;
		name: string;
		heading?: boolean;
		/** the `<h1>`'s id (with `heading`), for a landmark that is named by it */
		headingId?: string;
	};

	let { messageKey, name, heading = false, headingId }: Props = $props();

	// A private-use code point stands in for the name so the message splits around it.
	const SLOT = '';
	const parts = $derived($_(messageKey, { values: { tenant: SLOT } }).split(SLOT));
	const rest = $derived(parts.slice(1).join(''));
</script>

{#snippet isolated()}<bdi class="inline-block max-w-full align-bottom break-words" title={name}
		>{name}</bdi
	>{/snippet}

{#if heading}
	{parts[0]}
	<h1 id={headingId} class="inline font-semibold">{@render isolated()}</h1>
	{rest}
{:else}
	{parts[0]}{@render isolated()}{rest}
{/if}
