<script lang="ts">
	/**
	 * RowsWidget: a card that is a list of rows (Today, approvals, alerts, follow-ups, orders, invoices, reminders,
	 * activity): the Home card around a `RowList`.
	 */
	import type { Snippet } from 'svelte';
	import type { RowView } from '../row-views.ts';
	import type { WidgetSlot } from '../home-layout.ts';
	import RowList from './RowList.svelte';
	import Widget from './HomeWidgetCard.svelte';

	type Props = {
		slot: WidgetSlot;
		title: string;
		meta?: string;
		rows: readonly RowView[];
		/** What the card says with no rows. */
		empty: string;
		footer?: Snippet;
	};
	let { slot, title, meta, rows, empty, footer }: Props = $props();
</script>

<Widget {slot} {title} {meta} {footer}>
	<RowList {rows} app={slot.app} {empty} />
</Widget>
