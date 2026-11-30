<script lang="ts">
	/**
	 * PurchaseCard: what waits on the supplier side (Go's `GET /purchase/summary`; not part of the Home summary, so the
	 * card reads it itself): the most urgent counters, each opening its section of the Purchase app, and "View all".
	 * Drawn only for a caller who may read Purchase (`webCardsFor`).
	 */
	import { _ } from 'svelte-i18n';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import { purchaseSummaryQuery } from '#lib/features/purchase/index.ts';
	import { useAppLinks } from '../app-links.ts';
	import type { WidgetSlot } from '../home-layout.ts';
	import { translator } from '../row-views.ts';
	import { purchaseWidget, shownFooter } from '../row-widgets.ts';
	import RowList from './RowList.svelte';
	import ViewAllFooter from './ViewAllFooter.svelte';
	import Widget from './Widget.svelte';

	let { slot }: { slot: WidgetSlot } = $props();

	const query = purchaseSummaryQuery(() => true);
	const t = $derived(translator($_));
	const card = $derived(query.data ? purchaseWidget(query.data, t) : undefined);
	const links = useAppLinks();
	const footer = $derived(card ? shownFooter(card.footer, links()) : undefined);
</script>

{#snippet footerOf()}
	{#if footer}<ViewAllFooter {footer} />{/if}
{/snippet}

<Widget
	{slot}
	title={$_('home.purchase.title')}
	meta={card?.meta}
	footer={footer ? footerOf : undefined}
>
	<QueryState {query} noun={$_('home.purchase.noun')}>
		<RowList rows={card?.rows ?? []} app={slot.app} empty={$_('home.purchase.empty')} />
	</QueryState>
</Widget>
