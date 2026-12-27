<script lang="ts">
	/**
	 * The Orders app: an AppFrame of section nav (Orders, Quotations: each only for a person who may read it), the
	 * newest-first list of the open kind and the record beside it. The route is `/orders/{kind}/{id?}`. An order is
	 * made by approving a quotation, so the app's one create action is "New quotation". The lists are Go's keyset
	 * reads: the filters and sort live in the URL, the typed search, the owners and the team are page state, and a link
	 * from a lead narrows them to one customer. The route remounts the app per kind.
	 */
	import ExportAction from '#lib/components/data/ExportAction.svelte';
	import { EXPORT_ACCESS } from '#lib/config/nav.ts';
	import { sheetFiles } from '#lib/hooks/use-export.svelte.ts';
	import { createNewParam } from '#lib/hooks/use-new-param.svelte.ts';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import { resolve } from '$app/paths';
	import type { ResolvedPathname } from '$app/types';
	import {
		ListPane,
		ListRow,
		ListToolbar,
		ownerTeamFields,
		type FilterBarField
	} from '#lib/components/data/index.ts';
	import type { MemberFieldProps } from '#lib/components/data/FilterBar.svelte';
	import { untrack, type Component } from 'svelte';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import { Badge, Button, EmptyState, StatusPill } from '#lib/components/ui/index.ts';
	import { ClipboardList, Icon, Plus, X } from '#lib/icons/index.ts';
	import { createListState, createPaneSelection } from '#lib/hooks/index.ts';
	import { SavedViewsMenu } from '#lib/features/saved-views/index.ts';
	import { nameMemberFilters } from '#lib/features/users/index.ts';
	import { SEARCH_MAX } from '#lib/utils/search-text.ts';
	import { ACTION, P, session } from '#lib/features/auth/index.ts';
	import { formatDate, formatMoney } from '#lib/utils/format.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import { ORDERS_LIST, QUOTATIONS_LIST } from '../list-config';
	import { orderSectionViews } from '../section-views';
	import { exportOrders, exportQuotations, ordersList, quotationsList } from '../queries';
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
	let {
		kind,
		id,
		memberField
	}: {
		kind: Kind;
		id?: string;
		/** the member picker, handed in by the route */
		memberField: Component<MemberFieldProps>;
	} = $props();

	// a kind this person may not read (a typed link) is the same answer as one that does not exist
	const available = $derived(
		session.canAny(kind === 'orders' ? P.ordersOrdersRead : P.ordersQuotationsRead)
	);
	const canQuote = $derived(session.canAny(...ACTION.quotationManage));

	// the route remounts the app per kind, so each list keeps its own config
	const config = untrack(() => (kind === 'orders' ? ORDERS_LIST : QUOTATIONS_LIST));
	const listState = createListState(config);
	const { filters, search } = listState;

	// an owner is picked among the members Go lets this person assign to, so the fields need that right
	const ownerOffered = $derived(session.canAny(...ACTION.leadAssign));
	const owners = $derived(ownerOffered ? listState.page : undefined);
	nameMemberFilters(() => owners);
	const fields = $derived<FilterBarField[]>(
		ownerOffered ? [...config.fields, ...ownerTeamFields(memberField)] : config.fields
	);

	// a link from a lead narrows the list to that customer; it is not a chip (an id is no label), it has its own row
	const customerLeadId = $derived(customerLink(page.url.searchParams.get('customer_lead_id')));

	// the list and its export read the same params
	const orderParams = $derived(
		orderListParams(
			filters.filters,
			customerLeadId,
			search.value,
			owners?.values,
			listState.sort.value
		)
	);
	const orders = ordersList(
		() => orderParams,
		() => available && kind === 'orders'
	);
	const quotationParams = $derived(
		quotationListParams(
			filters.filters,
			customerLeadId,
			search.value,
			owners?.values,
			listState.sort.value
		)
	);
	const quotations = quotationsList(
		() => quotationParams,
		() => available && kind === 'quotations'
	);
	listState.readBack(() => (kind === 'orders' ? orders : quotations));
	const narrowed = $derived(
		filters.hasActive ||
			(owners?.chips.length ?? 0) > 0 ||
			Boolean(customerLeadId) ||
			search.value !== ''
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

{#snippet savedViews()}
	<SavedViewsMenu list={listState} />
{/snippet}

{#snippet exportOrderList()}
	<ExportAction
		access={EXPORT_ACCESS.orders}
		caps={session.capabilities}
		inTenantContext={session.inTenantContext}
		files={sheetFiles('POST /v1/orders/orders/export', (format) =>
			exportOrders(orderParams, format)
		)}
	/>
{/snippet}

{#snippet exportQuotationList()}
	<ExportAction
		access={EXPORT_ACCESS.quotations}
		caps={session.capabilities}
		inTenantContext={session.inTenantContext}
		files={sheetFiles('POST /v1/orders/quotations/export', (format) =>
			exportQuotations(quotationParams, format)
		)}
	/>
{/snippet}

{#snippet toolbar()}
	<ListToolbar
		export={kind === 'orders' ? exportOrderList : exportQuotationList}
		views={savedViews}
		search={{
			value: search.value,
			onSearch: (q) => (search.value = q),
			label: 'Search by customer or number',
			placeholder: 'Search by customer or number',
			maxlength: SEARCH_MAX
		}}
		{fields}
		urlFilters={filters}
		pageFilters={owners}
		sort={listState.sort}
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
				<SectionNav items={orderSectionViews()} label="Orders views" />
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
						empty={narrowed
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
						empty={narrowed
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
