<script lang="ts">
	/**
	 * The Orders app: an AppFrame of section nav (Orders, Quotations: each only for a person who may read it), the
	 * newest-first list of the open kind and the record beside it. The route is `/orders/{kind}/{id?}`. An order is
	 * made by approving a quotation, so the app's one create action is "New quotation". The lists are Go's keyset
	 * reads (status and placed-day filters in the URL; a link from a lead narrows them to one customer).
	 */
	import { createNewParam } from '#lib/hooks/use-new-param.svelte.ts';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import { resolve } from '$app/paths';
	import type { ResolvedPathname } from '$app/types';
	import { filterAccept, ListPane, ListRow, ListToolbar } from '#lib/components/data/index.ts';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import { Badge, Button, EmptyState, StatusPill } from '#lib/components/ui/index.ts';
	import { ClipboardList, Icon, Plus, X } from '#lib/icons/index.ts';
	import { createListSearch, createPaneSelection, createUrlFilters } from '#lib/hooks/index.ts';
	import { SEARCH_MAX } from '#lib/utils/search-text.ts';
	import { ACTION, P, session } from '#lib/features/auth/index.ts';
	import { formatDate, formatMoney } from '#lib/utils/format.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import {
		ORDER_FILTER_FIELDS,
		QUOTATION_FILTER_FIELDS,
		type RecordUrlFilters
	} from '../filter-fields';
	import { ordersList, quotationsList } from '../queries';
	import {
		customerLink,
		orderListParams,
		orderRow,
		quotationListParams,
		quotationRow,
		type RecordRowVm
	} from '../view-models';
	import OrderDetail from './OrderDetail.svelte';
	import QuotationDetail from './QuotationDetail.svelte';
	import QuotationFormSheet from './QuotationFormSheet.svelte';

	const STOCK_PILL = [{ value: 'short', label: 'Stock short', variant: 'warning' as const }];

	type Kind = 'orders' | 'quotations';
	let { kind, id }: { kind: Kind; id?: string } = $props();

	const kinds = $derived(
		[
			{ kind: 'orders' as const, label: 'Orders', allowed: session.canAny(P.ordersOrdersRead) },
			{
				kind: 'quotations' as const,
				label: 'Quotations',
				allowed: session.canAny(P.ordersQuotationsRead)
			}
		].filter((k) => k.allowed)
	);
	// a kind this person may not read (a typed link) is the same answer as one that does not exist
	const available = $derived(kinds.some((k) => k.kind === kind));
	const canQuote = $derived(session.canAny(...ACTION.quotationManage));

	const filters = createUrlFilters<RecordUrlFilters>(
		{
			status: { type: 'string', label: 'Status' },
			placed_from: { type: 'string', label: 'Placed from' },
			placed_to: { type: 'string', label: 'Placed to' },
			stock: { type: 'string', label: 'Stock' }
		},
		{ accept: filterAccept([...ORDER_FILTER_FIELDS, ...QUOTATION_FILTER_FIELDS]) }
	);
	// the state options differ per kind: a state of the other kind is read as absent by the list query
	const fields = $derived(kind === 'orders' ? ORDER_FILTER_FIELDS : QUOTATION_FILTER_FIELDS);

	// a link from a lead narrows the list to that customer; it is not a chip (an id is no label), it has its own row
	const customerLeadId = $derived(customerLink(page.url.searchParams.get('customer_lead_id')));

	// the customer's name, searched by Go (starts with, from three characters: the list query applies Go's rule); the
	// text is the page's, not the URL's
	const search = createListSearch();

	const orders = ordersList(
		() => orderListParams(filters.filters, customerLeadId, search.value),
		() => available && kind === 'orders'
	);
	const quotations = quotationsList(
		() => quotationListParams(filters.filters, customerLeadId, search.value),
		() => available && kind === 'quotations'
	);

	let filtersOpen = $state(false);
	// "New quotation" from the New menu (or n) lands here with ?new=1
	let quoting = $state(false);
	createNewParam(
		() => (quoting = true),
		() => canQuote
	);

	const pathOf = (k: Kind, recordId?: string) =>
		resolve('/(app)/orders/[kind=orderkind]/[[id=uuid]]', { kind: k, id: recordId });
	const openPath = (recordId: string) => `${pathOf(kind, recordId)}${page.url.search}`;
	// the open record is the route's id; opening and closing it are history entries (Back closes it)
	const selection = createPaneSelection('order', {
		id: () => id,
		path: (recordId) => `${pathOf(kind, recordId)}${page.url.search}`
	});
	const clearCustomer = () => {
		const q = new SvelteURLSearchParams(page.url.search);
		q.delete('customer_lead_id');
		// not-a-guard: drops the customer filter from the URL
		void goto(`${pathOf(kind, id)}${q.size ? `?${q}` : ''}` as ResolvedPathname, {
			replace: true,
			state: page.state
		});
	};
	const title = $derived(kind === 'orders' ? 'Orders' : 'Quotations');
</script>

<svelte:head><title>{title} · LeadKart</title></svelte:head>
<PageHeader {title} />

{#snippet recordRow(r: RecordRowVm)}
	<ListRow href={openPath(r.id)} onclick={selection.linkClick(r.id)} current={r.id === id}>
		{#snippet title()}{r.title}{/snippet}
		{#snippet sub()}{r.sub}{/snippet}
		{#snippet meta()}{formatDate(r.createdAt)}{/snippet}
		{#snippet amount()}
			<span class="flex flex-col items-end gap-0.5">
				<span>{formatMoney(r.amount_paise)}</span>
				<Badge variant={r.stateVariant} size="sm">{r.stateLabel}</Badge>
				{#if r.stockShort}
					<StatusPill value="short" options={STOCK_PILL} />
				{/if}
			</span>
		{/snippet}
	</ListRow>
{/snippet}

{#snippet toolbar()}
	<ListToolbar
		search={{
			value: search.value,
			onSearch: (q) => (search.value = q),
			label: 'Search by customer name',
			placeholder: 'Search by customer name',
			maxlength: SEARCH_MAX
		}}
		{fields}
		urlFilters={filters}
		bind:filtersOpen
	>
		{#snippet actions()}
			{#if customerLeadId}
				<Button variant="secondary" size="sm" onclick={clearCustomer}>
					One customer <Icon icon={X} size="xs" />
				</Button>
			{/if}
		{/snippet}
	</ListToolbar>
{/snippet}

{#snippet newQuote()}
	{#if canQuote}
		<Button size="sm" onclick={() => (quoting = true)}>
			<Icon icon={Plus} size="xs" /> New quotation
		</Button>
	{/if}
{/snippet}

<div data-app-fit>
	{#if !available}
		<EmptyState
			icon={ClipboardList}
			title="This list isn't available"
			description="Pick another list of Orders from the section menu."
		/>
	{:else}
		<AppFrame
			bind:detailOpen={selection.detailOpen}
			detailTitle={kind === 'orders' ? 'Order' : 'Quotation'}
		>
			{#snippet nav()}
				<SectionNav
					items={kinds.map((k) => ({ href: pathOf(k.kind), label: k.label }))}
					label="Orders views"
				/>
			{/snippet}

			{#snippet list()}
				{#if kind === 'orders'}
					<ListPane
						list={orders}
						app="orders"
						title="Orders"
						noun="orders"
						testId="orders-list"
						rowKey={(o) => o.id}
						action={newQuote}
						{toolbar}
						empty={filters.hasActive || customerLeadId || search.value
							? { title: 'No order matches', description: 'Try a different filter.' }
							: {
									title: 'No orders yet',
									description: 'An order is made when a quotation is approved.'
								}}
					>
						{#snippet row(o)}{@render recordRow(orderRow(o))}{/snippet}
					</ListPane>
				{:else}
					<ListPane
						list={quotations}
						app="orders"
						title="Quotations"
						noun="quotations"
						testId="quotations-list"
						rowKey={(q) => q.id}
						action={newQuote}
						{toolbar}
						empty={filters.hasActive || customerLeadId || search.value
							? { title: 'No quotation matches', description: 'Try a different filter.' }
							: { title: 'No quotations yet', description: 'Quote a lead to start an order.' }}
					>
						{#snippet row(q)}{@render recordRow(quotationRow(q))}{/snippet}
					</ListPane>
				{/if}
			{/snippet}

			{#snippet detail()}
				{#if id}
					{#key `${kind}:${id}`}
						{#if kind === 'orders'}<OrderDetail {id} />{:else}<QuotationDetail {id} />{/if}
					{/key}
				{:else}
					<EmptyState
						icon={ClipboardList}
						title={kind === 'orders' ? 'Pick an order' : 'Pick a quotation'}
						description="Its lines, payments and next step open here."
					/>
				{/if}
			{/snippet}
		</AppFrame>
	{/if}
</div>

<QuotationFormSheet
	bind:open={quoting}
	onOpenChange={(o) => (quoting = o)}
	onCreated={(qid) =>
		// not-a-guard: opens the quotation that was just made
		void goto(`${pathOf('quotations', qid)}` as ResolvedPathname)}
/>
