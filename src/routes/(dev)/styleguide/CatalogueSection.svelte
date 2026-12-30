<script lang="ts" module>
	/** A sub-heading inside a catalogue section: the component or pattern's name and, optionally, what its states show. */
	export { row };
</script>

<script lang="ts">
	/**
	 * One section of the design-system catalogue: a landmark named by its own `<h2>` (`<id>-heading`, which the visual
	 * and a11y specs address through `tests/e2e/helpers/styleguide-sections.ts`). A `panel` section holds its demos on a card;
	 * a section whose demos are cards themselves does not nest another.
	 */
	import type { Snippet } from 'svelte';
	import { Card } from '#lib/components/ui/index.ts';

	let {
		id,
		title,
		panel = false,
		children
	}: { id: string; title: string; panel?: boolean; children: Snippet } = $props();
</script>

{#snippet row(title: string, note?: string)}
	<div class="stack stack-tight">
		<h3 class="h4">{title}</h3>
		{#if note}<p class="caption text-muted-foreground">{note}</p>{/if}
	</div>
{/snippet}

{#snippet body()}
	<h2 id="{id}-heading" class="h2">{title}</h2>
	{@render children()}
{/snippet}

<section aria-labelledby="{id}-heading" class="stack stack-loose">
	{#if panel}
		<!-- a gap of the stack's own size, and no clip: a demo's popover or wide table must not be cut -->
		<Card.Root padding="lg" class="gap-8 overflow-visible">{@render body()}</Card.Root>
	{:else}
		{@render body()}
	{/if}
</section>
