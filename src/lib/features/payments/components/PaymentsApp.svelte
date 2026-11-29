<script lang="ts">
	/**
	 * The Payments app: an AppFrame of section nav (Due, then the cheque lists), the list of the open section and the
	 * record beside it. The route is `/payments/{view}/{id?}`. Due is what customers owe, oldest due date first, with a
	 * status Go derives on the company's business date (only overdue is red). The cheque lists are the register: to
	 * deposit, post-dated, in clearing, bounced, cleared. A cheque is logged from the invoice it pays (Pay by cheque).
	 */
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { filterAccept, ListPane, ListRow, ListToolbar } from '#lib/components/data/index.ts';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import { Badge, EmptyState } from '#lib/components/ui/index.ts';
	import { Coins } from '#lib/icons/index.ts';
	import { createListSearch, createPaneSelection, createUrlFilters } from '#lib/hooks/index.ts';
	import { SEARCH_MAX } from '#lib/utils/search-text.ts';
	import { formatMoney } from '#lib/utils/format.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import { DUE_FILTER_FIELDS, type DueUrlFilters } from '../filter-fields';
	import { chequesList, receivablesList } from '../queries';
	import type { PaymentView } from '../schemas';
	import {
		chequeListParams,
		chequeRow,
		customerLink,
		dueRow,
		isChequeView,
		PAYMENT_VIEWS,
		receivableListParams,
		type ChequeRowVm,
		type DueRowVm
	} from '../view-models';
	import ChequeDetail from './ChequeDetail.svelte';
	import DueDetail from './DueDetail.svelte';

	let { view, id }: { view: PaymentView; id?: string } = $props();

	const cheques = $derived(isChequeView(view));
	const title = $derived(PAYMENT_VIEWS.find((v) => v.view === view)?.label ?? 'Payments');

	const filters = createUrlFilters<DueUrlFilters>(
		{ status: { type: 'string', label: 'Status' } },
		{ accept: filterAccept(DUE_FILTER_FIELDS) }
	);
	const customerLeadId = $derived(customerLink(page.url.searchParams.get('customer_lead_id')));
	const search = createListSearch();

	const dues = receivablesList(
		() => receivableListParams(filters.filters.status, customerLeadId, search.value),
		() => !cheques
	);
	const chequeRows = chequesList(
		() => chequeListParams(view, customerLeadId, search.value),
		() => cheques
	);

	let filtersOpen = $state(false);

	const pathOf = (v: PaymentView, recordId?: string) =>
		resolve('/(app)/payments/[view=paymentview]/[[id=uuid]]', { view: v, id: recordId });
	const openPath = (recordId: string) => `${pathOf(view, recordId)}${page.url.search}`;
	const selection = createPaneSelection('payment', {
		id: () => id,
		path: (recordId) => `${pathOf(view, recordId)}${page.url.search}`
	});
</script>

<svelte:head><title>{title} · Payments · LeadKart</title></svelte:head>
<PageHeader title="Payments" />

{#snippet rowOf(r: DueRowVm | ChequeRowVm)}
	<ListRow href={openPath(r.id)} onclick={selection.linkClick(r.id)} current={r.id === id}>
		{#snippet title()}{r.title}{/snippet}
		{#snippet sub()}{r.sub}{/snippet}
		{#snippet meta()}{r.meta}{/snippet}
		{#snippet amount()}
			<span class="flex flex-col items-end gap-0.5">
				<span>{formatMoney(r.amount_paise)}</span>
				<Badge variant={r.status.variant} size="sm">{r.status.label}</Badge>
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
		fields={cheques ? [] : DUE_FILTER_FIELDS}
		urlFilters={filters}
		bind:filtersOpen
	/>
{/snippet}

<div data-app-fit>
	<AppFrame bind:detailOpen={selection.detailOpen} detailTitle={cheques ? 'Cheque' : 'Invoice'}>
		{#snippet nav()}
			<SectionNav
				items={PAYMENT_VIEWS.map((v) => ({ href: pathOf(v.view), label: v.label }))}
				label="Payments views"
			/>
		{/snippet}

		{#snippet list()}
			{#if cheques}
				<ListPane
					list={chequeRows}
					app="payments"
					{title}
					noun="cheques"
					testId="cheques-list"
					rowKey={(c) => c.id}
					{toolbar}
					empty={search.value || customerLeadId
						? { title: 'No cheque matches', description: 'Try a different search.' }
						: {
								title: 'No cheques here',
								description: 'Log a cheque from the invoice it pays.'
							}}
				>
					{#snippet row(c)}{@render rowOf(chequeRow(c))}{/snippet}
				</ListPane>
			{:else}
				<ListPane
					list={dues}
					app="payments"
					title="Due"
					noun="invoices"
					testId="due-list"
					rowKey={(r) => r.invoice_id}
					{toolbar}
					empty={filters.hasActive || search.value || customerLeadId
						? { title: 'No invoice matches', description: 'Try a different filter.' }
						: { title: 'Nothing is owed', description: 'Invoices still unpaid show here.' }}
				>
					{#snippet row(r)}{@render rowOf(dueRow(r))}{/snippet}
				</ListPane>
			{/if}
		{/snippet}

		{#snippet detail()}
			{#if id}
				{#key `${view}:${id}`}
					{#if cheques}<ChequeDetail {id} />{:else}<DueDetail {id} />{/if}
				{/key}
			{:else}
				<EmptyState
					icon={Coins}
					title={cheques ? 'Pick a cheque' : 'Pick an invoice'}
					description={cheques
						? 'Where it is, what it pays and its next step open here.'
						: 'What is owed, how late, and what to do next open here.'}
				/>
			{/if}
		{/snippet}
	</AppFrame>
</div>
