<script lang="ts">
	/**
	 * RowsCard: the one component of every list card on Home. Which list it is comes from the slot's key; the
	 * title, rows and footer are built by `row-widgets.ts`, so a new list card needs an entry there, not a component.
	 */
	import { _ } from 'svelte-i18n';
	import { useAppLinks } from '../app-links.ts';
	import { rowWidgetOf } from '../row-widgets.ts';
	import { translator } from '../row-views.ts';
	import type { WidgetSlot } from '../home-layout.ts';
	import RowsWidget from './RowsWidget.svelte';
	import ViewAllFooter, { showsFooter } from './ViewAllFooter.svelte';

	let { slot, data }: { slot: WidgetSlot; data: unknown } = $props();

	const t = $derived(translator($_));
	const card = $derived(rowWidgetOf(slot.key, data, t));
	const links = useAppLinks();
	const footer = $derived(showsFooter(card?.footer, links()) ? card?.footer : undefined);
</script>

{#snippet footerOf()}
	{#if footer}<ViewAllFooter {footer} />{/if}
{/snippet}

{#if card}
	<RowsWidget
		{slot}
		title={card.title}
		meta={card.meta}
		rows={card.rows}
		empty={card.empty}
		footer={footer ? footerOf : undefined}
	/>
{/if}
