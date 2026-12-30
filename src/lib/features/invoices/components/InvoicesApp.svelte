<script lang="ts">
	/**
	 * The Invoices screen of the Orders app: every invoice the company has issued, with what is still owed, and one
	 * invoice beside it. The route is `/invoices/{id?}`. An invoice is made by invoicing an order, so there is no
	 * create action. Status, issued days and sort live in the URL; the typed search is page state.
	 */
	import ExportAction from '#lib/components/data/ExportAction.svelte';
	import { EXPORT_ACCESS } from '#lib/config/nav.ts';
	import { sheetFiles } from '#lib/hooks/use-export.svelte.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { resolve } from '$app/paths';
	import { ListPane, ListRow, ListToolbar } from '#lib/components/data/index.ts';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import { Badge, EmptyState } from '#lib/components/ui/index.ts';
	import { FileText } from '#lib/icons/index.ts';
	import { createListState, createPaneSelection, listQuery } from '#lib/hooks/index.ts';
	import { SavedViewsMenu } from '#lib/features/saved-views/index.ts';
	import { orderSectionViews } from '#lib/features/orders/index.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import { businessDay } from '#lib/utils/business-time.ts';
	import { parseDate } from '@internationalized/date';
	import { formatMoney } from '#lib/utils/format.ts';
	import { SEARCH_MAX } from '#lib/utils/search-text.ts';
	import { INVOICE_SEARCH_HINT } from '../invoice-filters';
	import { INVOICES_LIST } from '../list-config';
	import { exportInvoices, invoicesList } from '../queries';
	import { invoiceEmpty, invoiceListParams, invoiceRow } from '../view-models';
	import InvoiceDetail from './InvoiceDetail.svelte';

	let { id }: { id?: string } = $props();

	const listState = createListState(INVOICES_LIST);
	const { filters, search } = listState;
	const invoiceParams = $derived(
		invoiceListParams(filters.filters, search.value, listState.sort.value)
	);
	const invoices = invoicesList(() => invoiceParams);
	listState.readBack(() => invoices);
	const narrowed = $derived(filters.hasActive || search.value !== '');
	let filtersOpen = $state(false);
	// the company's business day, which Go's overdue status is worked out from
	const today = parseDate(businessDay(new Date()));

	const openPath = (invoiceId?: string) =>
		`${resolve('/(app)/invoices/[[id=uuid]]', { id: invoiceId })}${listQuery()}`;
	const selection = createPaneSelection('invoice', { id: () => id, path: openPath });
</script>

{#snippet exportInvoiceList()}
	<ExportAction
		access={EXPORT_ACCESS.invoices}
		caps={session.capabilities}
		inTenantContext={session.inTenantContext}
		files={sheetFiles('POST /v1/orders/invoices/export', (format) =>
			exportInvoices(invoiceParams, format)
		)}
	/>
{/snippet}

{#snippet savedViews()}
	<SavedViewsMenu list={listState} />
{/snippet}

<svelte:head><title>Invoices · LeadKart</title></svelte:head>
<PageHeader title="Invoices" />

<div data-app-fit>
	<AppFrame bind:detailOpen={selection.detailOpen} detailTitle="Invoice">
		{#snippet nav()}<SectionNav items={orderSectionViews()} label="Orders views" />{/snippet}

		{#snippet list()}
			<ListPane
				list={invoices}
				app="orders"
				title="Invoices"
				noun="invoices"
				testId="invoices-list"
				rowKey={(i) => i.id}
				empty={narrowed
					? { ...invoiceEmpty(true, search.value), clear: listState.clear }
					: invoiceEmpty(false)}
			>
				{#snippet toolbar()}
					<ListToolbar
						views={savedViews}
						search={{
							value: search.value,
							onSearch: (q) => (search.value = q),
							label: 'Search by number or customer',
							placeholder: 'Search by number or customer',
							maxlength: SEARCH_MAX,
							hint: INVOICE_SEARCH_HINT
						}}
						fields={INVOICES_LIST.fields}
						urlFilters={filters}
						sort={listState.sort}
						export={exportInvoiceList}
						bind:filtersOpen
					/>
				{/snippet}
				{#snippet row(invoice)}
					{@const r = invoiceRow(invoice, today)}
					<ListRow href={openPath(r.id)} onclick={selection.linkClick(r.id)} current={r.id === id}>
						{#snippet title()}{r.title}{/snippet}
						{#snippet sub()}{r.sub}{/snippet}
						{#snippet meta()}{r.dueLabel}{/snippet}
						{#snippet amount()}
							<span class="flex flex-col items-end gap-0.5">
								<span>{formatMoney(r.amount_paise)}</span>
								{#if r.outstanding_paise > 0}
									<span class="text-muted-foreground text-meta">
										{formatMoney(r.outstanding_paise)} due
									</span>
								{/if}
								<Badge variant={r.stateVariant} size="sm">{r.stateLabel}</Badge>
							</span>
						{/snippet}
					</ListRow>
				{/snippet}
			</ListPane>
		{/snippet}

		{#snippet detail()}
			{#if id}
				{#key id}<InvoiceDetail {id} />{/key}
			{:else}
				<EmptyState
					icon={FileText}
					title="Pick an invoice"
					description="Its lines, tax and order open here."
				/>
			{/if}
		{/snippet}
	</AppFrame>
</div>
