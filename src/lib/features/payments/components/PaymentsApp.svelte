<script lang="ts">
	import ExportAction from '#lib/components/data/ExportAction.svelte';
	import { sheetFiles } from '#lib/hooks/use-export.svelte.ts';
	import type { Component } from 'svelte';
	/**
	 * The Payments app: an AppFrame of section nav (Due, then the cheque lists), the list of the open section and the
	 * record beside it. The route is `/payments/{view}/{id?}`; what a customer owed before LeadKart (an opening
	 * receivable, a Due row of its own kind) opens at `/payments/due/opening/{id}` (`opening`), its own resource. Due is what customers owe, oldest due date first, with a
	 * status Go derives on the company's business date (only overdue is red). The cheque lists are the register: to
	 * deposit, post-dated, in clearing, bounced, cleared, handed back. A cheque is logged with the Record cheque button,
	 * or the hand-off from "record a payment" / "Pay by cheque" opens the same sheet for a customer and an invoice
	 * (carried in the page's state, never the address).
	 */
	import { SavedViewsMenu } from '#lib/features/saved-views/index.ts';
	import { createNewParam } from '#lib/hooks/use-new-param.svelte.ts';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import type { ResolvedPathname } from '$app/types';
	import { readChequeHandoff, withoutChequeHandoff } from '#lib/utils/cheque-handoff.ts';
	import {
		ContactActions,
		ListPane,
		ListRow,
		ListToolbar,
		ownerTeamFields,
		type FilterBarField
	} from '#lib/components/data/index.ts';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import {
		loadRecordReceiptSheet,
		exportReceipts,
		receiptState,
		receiptsList
	} from '#lib/features/credit/index.ts';
	import type { MemberFieldProps } from '#lib/components/data/FilterBar.svelte';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import { Badge, Button, EmptyState } from '#lib/components/ui/index.ts';
	import { Coins, Icon, Plus } from '#lib/icons/index.ts';
	import ImportAction from '#lib/components/data/ImportAction.svelte';
	import { createListState, createPaneSelection } from '#lib/hooks/index.ts';
	import { SEARCH_MAX } from '#lib/utils/search-text.ts';
	import { formatMoney } from '#lib/utils/format.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import { bankAccountField } from '../filter-fields';
	import { EXPORT_ACCESS, NAV_ROUTES } from '#lib/config/nav.ts';
	import { ACTION, P, session } from '#lib/features/auth/index.ts';
	import { bankAccountsQuery } from '#lib/features/company-settings/index.ts';
	import { nameMemberFilters } from '#lib/features/users/index.ts';
	import { customerAccountsList, exportCustomerAccounts } from '#lib/features/orders/index.ts';
	import {
		chequesList,
		depositSlipsList,
		exportCheques,
		exportDepositSlips,
		exportReceivables,
		receivablesList
	} from '../queries';
	import {
		CHEQUES_LIST,
		CUSTOMERS_LIST,
		DUE_LIST,
		RECEIPTS_LIST,
		SLIPS_LIST
	} from '../list-config';
	import { PAYMENT_VIEWS, PAYMENTS_NAV_LABEL, paymentViews } from '../views';
	import type { PaymentView } from '../schemas';
	import {
		chequeListParams,
		chequeRow,
		customerAccountParams,
		customerLink,
		customerRow,
		depositSlipParams,
		dueRow,
		isChequeView,
		receiptListParams,
		receiptRow,
		receivableListParams,
		slipRow,
		type PaymentRowVm
	} from '../view-models';
	import ChequeDetail from './ChequeDetail.svelte';
	import CustomerDetail from './CustomerDetail.svelte';
	import DueDetail from './DueDetail.svelte';
	import OpeningDetail from './OpeningDetail.svelte';
	import ReceiptDetail from './ReceiptDetail.svelte';
	import RecordChequeSheet from './RecordChequeSheet.svelte';
	import SlipDetail from './SlipDetail.svelte';
	import SlipSheet from './SlipSheet.svelte';

	let {
		view,
		id,
		opening = false,
		memberField
	}: {
		view: PaymentView;
		id?: string;
		opening?: boolean;
		memberField: Component<MemberFieldProps>;
	} = $props();

	const cheques = $derived(isChequeView(view));
	const slips = $derived(view === 'slips');
	const customers = $derived(view === 'customers');
	const receipts = $derived(view === 'receipts');
	const canRecordCheque = $derived(session.canAny(P.ordersPaymentsRecord));
	const canReconcile = $derived(session.canAny(P.ordersChequesReconcile));
	// "Record cheque" from the New menu (or n) lands here with ?new=1
	// on the Customers view the same lands on the receipt sheet ("Record receipt" from the New menu), not the cheque's
	let recording = $state(false);
	createNewParam(
		() => (recording = true),
		() => canRecordCheque
	);
	const receipting = $derived(recording && (customers || receipts));
	let making = $state(false);
	// the sheet opened for a customer and an invoice by a hand-off in the address; closing it takes the hand-off off
	const handoff = $derived(canRecordCheque ? readChequeHandoff(page.state) : null);
	function recordingChanged(open: boolean) {
		recording = open;
		if (!open && handoff) {
			// not-a-guard: the same address, its state without the hand-off
			void goto(`${page.url.pathname}${page.url.search}` as ResolvedPathname, {
				replace: true,
				shallow: true,
				state: withoutChequeHandoff(page.state)
			});
		}
	}
	const title = $derived(PAYMENT_VIEWS.find((v) => v.view === view)?.label ?? 'Payments');

	const customerLeadId = $derived(customerLink(page.url.searchParams.get('customer_lead_id')));
	// one state per list, each from its config: filters, sort and search
	const dueList = createListState(DUE_LIST);
	const chequeList = createListState(CHEQUES_LIST, () => view);
	const slipList = createListState(SLIPS_LIST);
	const customerList = createListState(CUSTOMERS_LIST);
	// the Receipts list: its filters, sort and search, from its config (the order Go applied is read back below)
	const receiptList = createListState(RECEIPTS_LIST);
	const orderId = $derived(customerLink(page.url.searchParams.get('order_id')));

	// each list and its export read the same params
	const dueParams = $derived(
		receivableListParams(
			dueList.filters.filters,
			customerLeadId,
			dueList.search.value,
			dueList.page?.values,
			dueList.sort.value
		)
	);
	const dues = receivablesList(
		() => dueParams,
		() => !cheques && !slips && !customers && !receipts
	);
	const customerParams = $derived(
		customerAccountParams(
			customerList.filters.filters,
			customerList.search.value,
			customerList.page?.values,
			customerList.sort.value
		)
	);
	const customerRows = customerAccountsList(
		() => customerParams,
		() => customers
	);
	const chequeParams = $derived(
		chequeListParams(
			view,
			customerLeadId,
			chequeList.search.value,
			chequeList.filters.filters,
			chequeList.page?.values,
			chequeList.sort.value
		)
	);
	const chequeRows = chequesList(
		() => chequeParams,
		() => cheques
	);
	const receiptParams = $derived(
		receiptListParams(
			receiptList.filters.filters,
			{ customerLeadId, orderId },
			receiptList.search.value,
			receiptList.sort.value
		)
	);
	const receiptRows = receiptsList(
		() => receiptParams,
		() => receipts
	);
	// the order Go applied is read back, so the menu shows it when the address did not say
	receiptList.readBack(() => (receipts ? receiptRows : undefined));
	const receiptsNarrowed = $derived(
		receiptList.filters.hasActive || receiptList.search.value !== ''
	);
	const slipParams = $derived(
		depositSlipParams(slipList.filters.filters, slipList.search.value, slipList.sort.value)
	);
	const slipRows = depositSlipsList(
		() => slipParams,
		() => slips && canReconcile
	);
	dueList.readBack(() => (cheques || slips || customers || receipts ? undefined : dues));
	chequeList.readBack(() => (cheques ? chequeRows : undefined));
	slipList.readBack(() => (slips ? slipRows : undefined));
	customerList.readBack(() => (customers ? customerRows : undefined));

	const narrowed = (l: {
		filters: { hasActive: boolean };
		page?: { hasActive: boolean };
		search: { value: string };
	}) => l.filters.hasActive || (l.page?.hasActive ?? false) || l.search.value !== '';

	// an owner is picked among the members Go lets this person assign to, so the fields need that right
	const ownerOffered = $derived(session.canAny(...ACTION.leadAssign));
	nameMemberFilters(() => (ownerOffered ? dueList.page : undefined));
	nameMemberFilters(() => (ownerOffered ? customerList.page : undefined));
	const withOwners = (fields: FilterBarField[]) =>
		ownerOffered ? [...fields, ...ownerTeamFields(memberField)] : fields;

	const bankAccounts = bankAccountsQuery(() => slips && canReconcile);
	const slipFields = $derived([
		bankAccountField(
			(bankAccounts.data ?? []).map((a) => ({
				value: a.id,
				label: `${a.name} (${a.account_number_masked})`
			}))
		),
		...SLIPS_LIST.fields
	]);

	let filtersOpen = $state(false);

	const pathOf = (v: PaymentView, recordId?: string) =>
		resolve('/(app)/payments/[view=paymentview]/[[id=uuid]]', { view: v, id: recordId });
	// the Due rows that are opening receivables (Go keys a row by its document): each opens its own record
	const openings = $derived(
		new Set(dues.items.filter((r) => r.document_kind === 'opening').map((r) => r.document_id))
	);
	const recordPath = (recordId?: string) =>
		recordId && (openings.has(recordId) || (opening && recordId === id))
			? resolve('/(app)/payments/due/opening/[id=uuid]', { id: recordId })
			: pathOf(view, recordId);
	const openPath = (recordId?: string) => `${recordPath(recordId)}${page.url.search}`;
	const selection = createPaneSelection('payment', { id: () => id, path: openPath });
</script>

{#snippet savedViews()}
	<SavedViewsMenu list={receiptList} />
{/snippet}

<svelte:head><title>{title} · Payments · LeadKart</title></svelte:head>
<PageHeader title="Payments" />

{#snippet receiptsToolbar()}
	<ListToolbar
		views={savedViews}
		search={{
			value: receiptList.search.value,
			onSearch: (q) => (receiptList.search.value = q),
			label: 'Search by receipt, reference or customer',
			placeholder: 'Search by receipt, reference or customer',
			maxlength: SEARCH_MAX
		}}
		fields={RECEIPTS_LIST.fields}
		urlFilters={receiptList.filters}
		sort={receiptList.sort}
		export={exportReceipt}
		bind:filtersOpen
	/>
{/snippet}

{#snippet rowOf(r: PaymentRowVm)}
	<ListRow href={openPath(r.id)} onclick={selection.linkClick(r.id)} current={r.id === id}>
		{#snippet title()}{#if r.struck}<s>{r.title}</s>{:else}{r.title}{/if}{/snippet}
		{#snippet sub()}{r.sub}{/snippet}
		{#snippet meta()}{r.meta}{/snippet}
		{#snippet amount()}
			<span class="flex flex-col items-end gap-0.5">
				<span>{formatMoney(r.amount_paise)}</span>
				<Badge variant={r.status.variant} size="sm">{r.status.label}</Badge>
			</span>
		{/snippet}
		{#snippet trailing()}
			{#if r.contact}
				<ContactActions
					phone={r.contact.phone}
					name={r.contact.name}
					whatsappText={r.contact.text ?? ''}
				/>
			{/if}
		{/snippet}
	</ListRow>
{/snippet}

{#snippet chequeViews()}<SavedViewsMenu list={chequeList} />{/snippet}
{#snippet slipViews()}<SavedViewsMenu list={slipList} />{/snippet}
{#snippet dueViews()}<SavedViewsMenu list={dueList} />{/snippet}
{#snippet customerViews()}<SavedViewsMenu list={customerList} />{/snippet}

{#snippet exportDue()}
	<ExportAction
		access={EXPORT_ACCESS.payments}
		caps={session.capabilities}
		inTenantContext={session.inTenantContext}
		files={sheetFiles('POST /v1/orders/receivables/export', (format) =>
			exportReceivables(dueParams, format)
		)}
	/>
{/snippet}

{#snippet exportCustomers()}
	<ExportAction
		access={EXPORT_ACCESS.payments}
		caps={session.capabilities}
		inTenantContext={session.inTenantContext}
		files={sheetFiles('POST /v1/orders/customer-accounts/export', (format) =>
			exportCustomerAccounts(customerParams, format)
		)}
	/>
{/snippet}

{#snippet exportCheque()}
	<ExportAction
		access={EXPORT_ACCESS.payments}
		caps={session.capabilities}
		inTenantContext={session.inTenantContext}
		files={sheetFiles('POST /v1/orders/cheques/export', (format) =>
			exportCheques(chequeParams, format)
		)}
	/>
{/snippet}

{#snippet exportSlips()}
	<ExportAction
		access={EXPORT_ACCESS.payments}
		caps={session.capabilities}
		inTenantContext={session.inTenantContext}
		files={sheetFiles('POST /v1/orders/deposit-slips/export', (format) =>
			exportDepositSlips(slipParams, format)
		)}
	/>
{/snippet}

{#snippet exportReceipt()}
	<ExportAction
		access={EXPORT_ACCESS.payments}
		caps={session.capabilities}
		inTenantContext={session.inTenantContext}
		files={sheetFiles('POST /v1/orders/receipts/export', (format) =>
			exportReceipts(receiptParams, format)
		)}
	/>
{/snippet}

{#snippet toolbar()}
	{#if slips}
		<ListToolbar
			views={slipViews}
			search={{
				value: slipList.search.value,
				onSearch: (q) => (slipList.search.value = q),
				label: 'Search by slip number',
				placeholder: 'Search by slip number',
				maxlength: 20
			}}
			fields={slipFields}
			urlFilters={slipList.filters}
			sort={slipList.sort}
			export={exportSlips}
			bind:filtersOpen
		/>
	{:else if customers}
		<ListToolbar
			views={customerViews}
			search={{
				value: customerList.search.value,
				onSearch: (q) => (customerList.search.value = q),
				label: 'Search by name, mobile or GSTIN',
				placeholder: 'Search by name, mobile or GSTIN',
				maxlength: SEARCH_MAX
			}}
			fields={withOwners(CUSTOMERS_LIST.fields)}
			urlFilters={customerList.filters}
			pageFilters={customerList.page}
			sort={customerList.sort}
			export={exportCustomers}
			bind:filtersOpen
		/>
	{:else if cheques}
		<ListToolbar
			views={chequeViews}
			search={{
				value: chequeList.search.value,
				onSearch: (q) => (chequeList.search.value = q),
				label: 'Search by customer or cheque number',
				placeholder: 'Search by customer or cheque number',
				maxlength: SEARCH_MAX
			}}
			fields={CHEQUES_LIST.fields}
			urlFilters={chequeList.filters}
			pageFilters={chequeList.page}
			sort={chequeList.sort}
			export={exportCheque}
			bind:filtersOpen
		/>
	{:else}
		<ListToolbar
			views={dueViews}
			search={{
				value: dueList.search.value,
				onSearch: (q) => (dueList.search.value = q),
				label: 'Search by customer or invoice number',
				placeholder: 'Search by customer or invoice number',
				maxlength: SEARCH_MAX
			}}
			fields={withOwners(DUE_LIST.fields)}
			urlFilters={dueList.filters}
			pageFilters={dueList.page}
			sort={dueList.sort}
			export={exportDue}
			bind:filtersOpen
		/>
	{/if}
{/snippet}

<div data-app-fit>
	<AppFrame
		bind:detailOpen={selection.detailOpen}
		detailTitle={slips
			? 'Deposit slip'
			: cheques
				? 'Cheque'
				: customers
					? 'Customer'
					: receipts
						? 'Receipt'
						: 'Invoice'}
	>
		{#snippet nav()}
			<SectionNav
				items={paymentViews(session.capabilities, session.inTenantContext)}
				label={PAYMENTS_NAV_LABEL}
			/>
		{/snippet}

		{#snippet list()}
			{#if slips}
				<ListPane
					list={slipRows}
					app="payments"
					title="Deposit slips"
					noun="deposit slips"
					testId="slips-list"
					rowKey={(s) => s.id}
					toolbar={canReconcile ? toolbar : undefined}
					empty={canReconcile && narrowed(slipList)
						? {
								title: 'No slip matches',
								description: 'Try a different filter.',
								clear: slipList.clear
							}
						: canReconcile
							? {
									title: 'No deposit slip yet',
									description: 'Make one for the cheques you take to the bank.'
								}
							: {
									title: 'Deposit slips are for accounts',
									description: 'You need the cheque reconcile permission.'
								}}
				>
					{#snippet action()}
						{#if canReconcile}
							<Button size="sm" onclick={() => (making = true)}>
								<Icon icon={Plus} size="xs" /> Make slip
							</Button>
						{/if}
					{/snippet}
					{#snippet row(s)}{@render rowOf(slipRow(s))}{/snippet}
				</ListPane>
			{:else if customers}
				<ListPane
					list={customerRows}
					app="payments"
					title="Customers"
					noun="customers"
					testId="customers-list"
					rowKey={(c) => c.customer_lead_id}
					{toolbar}
					empty={narrowed(customerList)
						? {
								title: 'No customer matches',
								description: 'Try a different filter.',
								clear: customerList.clear
							}
						: {
								title: 'No customer owes anything',
								description: 'Customers with an open invoice, or an account you set, show here.'
							}}
				>
					{#snippet action()}
						{#if canRecordCheque}
							<Button size="sm" variant="secondary" onclick={() => (recording = true)}>
								<Icon icon={Plus} size="xs" /> Record receipt
							</Button>
						{/if}
						<!-- customers and their open bills from a file (crm.customers.import and orders.customers.import, the page's own rule) -->
						<ImportAction
							route={NAV_ROUTES.paymentsImportCustomers}
							caps={session.capabilities}
							inTenantContext={session.inTenantContext}
							href={resolve('/(app)/payments/import/customers')}
						/>
					{/snippet}
					{#snippet row(c)}{@render rowOf(customerRow(c))}{/snippet}
				</ListPane>
			{:else if receipts}
				<ListPane
					list={receiptRows}
					app="payments"
					title="Receipts"
					noun="receipts"
					testId="receipts-list"
					rowKey={(r) => r.id}
					toolbar={receiptsToolbar}
					empty={receiptsNarrowed
						? {
								title: 'No receipt matches',
								description: 'Try a different filter.',
								clear: receiptList.clear
							}
						: customerLeadId || orderId
							? { title: 'No receipt here', description: 'Nothing was received for this yet.' }
							: {
									title: 'No receipt yet',
									description: 'Money you record from a customer shows here.'
								}}
				>
					{#snippet action()}
						{#if canRecordCheque}
							<Button size="sm" onclick={() => (recording = true)}>
								<Icon icon={Plus} size="xs" /> Record receipt
							</Button>
						{/if}
					{/snippet}
					{#snippet row(r)}{@render rowOf(receiptRow(r, receiptState(r)))}{/snippet}
				</ListPane>
			{:else if cheques}
				<ListPane
					list={chequeRows}
					app="payments"
					{title}
					noun="cheques"
					testId="cheques-list"
					rowKey={(c) => c.id}
					{toolbar}
					empty={narrowed(chequeList) || customerLeadId
						? { title: 'No cheque matches', description: 'Try a different search.' }
						: {
								title: 'No cheques here',
								description: 'Log a cheque here, or from the invoice it pays.'
							}}
				>
					{#snippet action()}
						{#if canRecordCheque}
							<Button size="sm" onclick={() => (recording = true)}>
								<Icon icon={Plus} size="xs" /> Record cheque
							</Button>
						{/if}
					{/snippet}
					{#snippet row(c)}{@render rowOf(chequeRow(c))}{/snippet}
				</ListPane>
			{:else}
				<ListPane
					list={dues}
					app="payments"
					title="Due"
					noun="invoices"
					testId="due-list"
					rowKey={(r) => r.document_id}
					{toolbar}
					empty={narrowed(dueList) || customerLeadId
						? { title: 'No invoice matches', description: 'Try a different filter.' }
						: { title: 'Nothing is owed', description: 'Invoices still unpaid show here.' }}
				>
					{#snippet action()}
						{#if canRecordCheque}
							<Button size="sm" variant="secondary" onclick={() => (recording = true)}>
								<Icon icon={Plus} size="xs" /> Record cheque
							</Button>
						{/if}
					{/snippet}
					{#snippet row(r)}{@render rowOf(dueRow(r))}{/snippet}
				</ListPane>
			{/if}
		{/snippet}

		{#snippet detail()}
			{#if id}
				{#key `${view}:${id}`}
					{#if slips}<SlipDetail {id} />{:else if receipts}<ReceiptDetail
							{id}
						/>{:else if cheques}<ChequeDetail {id} />{:else if customers}<CustomerDetail
							{id}
						/>{:else if opening}<OpeningDetail {id} />{:else}<DueDetail {id} />{/if}
				{/key}
			{:else}
				<EmptyState
					icon={Coins}
					title={slips
						? 'Pick a slip'
						: receipts
							? 'Pick a receipt'
							: cheques
								? 'Pick a cheque'
								: customers
									? 'Pick a customer'
									: 'Pick an invoice'}
					description={slips
						? 'Its bank account, cheques and total open here.'
						: receipts
							? 'What it paid, what is left on account and what it is set against open here.'
							: cheques
								? 'Where it is, what it pays and its next step open here.'
								: customers
									? 'What they owe, their terms and limit, and their credit hold open here.'
									: 'What is owed, how late, and what to do next open here.'}
				/>
			{/if}
		{/snippet}
	</AppFrame>
</div>

{#if canRecordCheque}
	<LazyComponent
		load={loadRecordReceiptSheet}
		when={receipting}
		onerror={() => (recording = false)}
		props={{ open: receipting, onOpenChange: (o: boolean) => (recording = o) }}
	/>
	<RecordChequeSheet
		open={(recording && !customers && !receipts) || handoff !== null}
		onOpenChange={recordingChanged}
		prefill={handoff}
	/>
{/if}
{#if canReconcile}
	<SlipSheet bind:open={making} onOpenChange={(o) => (making = o)} />
{/if}
