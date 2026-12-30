<script lang="ts">
	/**
	 * RowsCard: the one component of every list card on Home. Which list it is comes from the slot's key; the
	 * title, rows and footer are built by `row-widgets.ts`, so a new list card needs an entry there, not a component.
	 * A card that shows only its top rows (Today) ends with "N more to do", which opens the whole list in a sheet.
	 */
	import { _ } from 'svelte-i18n';
	import { Button } from '#lib/components/ui/index.ts';
	import { useAppLinks } from '../app-links.ts';
	import { useDrill } from '../home-drill-links.ts';
	import { rowWidgetOf, shownFooter } from '../row-widgets.ts';
	import { translator } from '../row-views.ts';
	import type { WidgetSlot } from '../home-layout.ts';
	import MoreRowsSheet from './MoreRowsSheet.svelte';
	import RowsWidget from './RowsWidget.svelte';
	import ViewAllFooter from './ViewAllFooter.svelte';

	let { slot, data }: { slot: WidgetSlot; data: unknown } = $props();

	const t = $derived(translator($_));
	const card = $derived(rowWidgetOf(slot.key, data, t));
	const links = useAppLinks();
	const drillOf = useDrill();
	const footer = $derived(shownFooter(card?.footer, links(), drillOf));
	let moreOpen = $state(false);
</script>

{#snippet footerOf()}
	{#if card?.more}
		<Button
			variant="secondary"
			size="sm"
			class="ms-auto"
			aria-haspopup="dialog"
			onclick={() => (moreOpen = true)}
		>
			{card.more.label}
		</Button>
	{:else if footer}
		<ViewAllFooter {footer} />
	{/if}
{/snippet}

{#if card}
	<RowsWidget
		{slot}
		title={card.title}
		meta={card.meta}
		rows={card.rows}
		empty={card.empty}
		footer={footer || card.more ? footerOf : undefined}
	/>
	{#if card.more}
		<MoreRowsSheet
			bind:open={moreOpen}
			title={card.more.title}
			rows={card.more.rows}
			app={slot.app}
		/>
	{/if}
{/if}
