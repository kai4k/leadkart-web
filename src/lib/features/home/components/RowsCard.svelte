<script lang="ts">
	/**
	 * RowsCard: the one component of every list card on Home. Which list it is comes from the slot's key; the
	 * title, rows and footer are built by `row-widgets.ts`, so a new list card needs an entry there, not a component.
	 */
	import { _ } from 'svelte-i18n';
	import { Button } from '#lib/components/ui/index.ts';
	import { useAppLinks } from '../app-links.ts';
	import { rowWidgetOf } from '../row-widgets.ts';
	import { translator } from '../row-views.ts';
	import type { WidgetSlot } from '../home-layout.ts';
	import RowsWidget from './RowsWidget.svelte';

	let { slot, data }: { slot: WidgetSlot; data: unknown } = $props();

	const t = $derived(translator($_));
	const card = $derived(rowWidgetOf(slot.key, data, t));
	const links = useAppLinks();
	const action = $derived(card?.footer?.action);
	const actionHref = $derived(action ? links()[action.link] : undefined);
</script>

{#snippet footerOf()}
	<span class="text-muted-foreground text-meta min-w-0">{card?.footer?.note ?? ''}</span>
	{#if action && actionHref}
		<Button variant="secondary" size="sm" href={actionHref}>{action.label}</Button>
	{/if}
{/snippet}

{#if card}
	<RowsWidget
		{slot}
		title={card.title}
		meta={card.meta}
		rows={card.rows}
		empty={card.empty}
		footer={card.footer ? footerOf : undefined}
	/>
{/if}
