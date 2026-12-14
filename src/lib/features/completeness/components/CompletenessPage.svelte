<script lang="ts">
	/**
	 * "Complete your data" (`/home/complete-your-data`): what the company's records miss after an import and what that
	 * stops. Per kind, how many records miss a field; then the company profile's own gaps, every field some record misses
	 * (in Go's order: blocking first, then the most records) and the rows that wait in an Import inbox. Each line opens
	 * the list its number counts. A gap that blocks nothing is shown without alarm: an imported customer may well have
	 * no PIN code yet. One working sheet (the app surface) that scrolls inside itself; each group on it is a tray.
	 */
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import WidgetGrid from '#lib/components/data/WidgetGrid.svelte';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import { EmptyState, StatCard } from '#lib/components/ui/index.ts';
	import { formatCount } from '#lib/utils/format.ts';
	import { dataCompletenessQuery } from '../queries.ts';
	import type { RecordKind } from '../schemas.ts';
	import {
		companyLines,
		completenessLines,
		isComplete,
		toFixLines,
		type CompletenessLine
	} from '../view-models.ts';
	import CompletenessLines from './CompletenessLines.svelte';

	const query = dataCompletenessQuery();

	const KIND_LABEL: Readonly<Record<RecordKind, { label: string; noun: string }>> = {
		product: { label: 'Products', noun: 'active products' },
		batch: { label: 'Batches', noun: 'batches' },
		supplier: { label: 'Suppliers', noun: 'active suppliers' },
		customer: { label: 'Customers', noun: 'customers' },
		opening_receivable: { label: 'Opening bills (customers)', noun: 'open opening bills' },
		opening_payable: { label: 'Opening bills (suppliers)', noun: 'open opening bills' }
	};
	const TILE_SPAN = '@min-pane-2/widgets:col-span-3';
</script>

<PageHeader
	title="Complete your data"
	description="What your records are missing, and what that stops. Fill a field and its line goes."
/>

{#snippet group(id: string, title: string, lines: readonly CompletenessLine[])}
	<section class="material-tray rounded-card stack stack-tight p-3" aria-labelledby={id}>
		<h2 {id} class="h6">{title}</h2>
		<CompletenessLines {lines} label={title} />
	</section>
{/snippet}

<div data-app-fit>
	<div
		class="material-sheet rounded-sheet min-h-0 overflow-y-auto p-(--space-fit-md)"
		data-testid="completeness-sheet"
	>
		<QueryState {query} noun="data completeness">
			{#snippet children(dto)}
				{#if isComplete(dto)}
					<EmptyState
						title="Nothing to complete"
						description="Every record has what quoting, invoicing, selling and dispatch need."
					/>
				{:else}
					{@const company = companyLines(dto)}
					{@const records = completenessLines(dto)}
					{@const inbox = toFixLines(dto)}
					<div class="stack">
						<WidgetGrid>
							{#each dto.kinds as k (k.kind)}
								<StatCard
									class={TILE_SPAN}
									label={KIND_LABEL[k.kind].label}
									value={formatCount(k.incomplete)}
									timeframe="Right now"
									hint={`of ${formatCount(k.total)} ${KIND_LABEL[k.kind].noun} miss a field`}
								/>
							{/each}
						</WidgetGrid>
						{#if company.length > 0}{@render group(
								'completeness-company',
								'Your company',
								company
							)}{/if}
						{#if records.length > 0}{@render group(
								'completeness-records',
								'Your records',
								records
							)}{/if}
						{#if inbox.length > 0}{@render group(
								'completeness-inbox',
								'Waiting in an Import inbox',
								inbox
							)}{/if}
					</div>
				{/if}
			{/snippet}
		</QueryState>
	</div>
</div>
