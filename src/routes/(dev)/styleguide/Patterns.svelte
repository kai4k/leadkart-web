<script lang="ts">
	/**
	 * Styleguide "Patterns": the composed pieces the pages are made of (KPI tile, status pill, empty state,
	 * description list, list rows, linked records, an app's import action, search and status chips, the list toolbar,
	 * the paged list, pagination, a transfer's result and the handover dialog, the action footer, the detail pane), each
	 * in its states: default, loading, error or empty where it has them. The shell, the dock and the tab bar are the
	 * fixture at /styleguide/shell; the app frame, section nav, list pane, settings frame and widget grid at
	 * /styleguide/layout.
	 * Static demo content, no API calls; English like the rest of the styleguide.
	 */
	import {
		filterAccept,
		IdChip,
		LinkedRecords,
		ListRow,
		ListToolbar,
		OneTimeSecret,
		PagedList,
		Pagination,
		PaneHeader,
		StatusChips,
		StatusListRow,
		type DataTableColumn,
		type FilterBarField,
		type PageFilterChip
	} from '#lib/components/data/index.ts';
	import EditableCell from '#lib/components/data/EditableCell.svelte';
	import IdentityCell from '#lib/components/data/IdentityCell.svelte';
	import ImportAction from '#lib/components/data/ImportAction.svelte';
	import ExportAction from '#lib/components/data/ExportAction.svelte';
	import ActiveListSection from '#lib/components/data/ActiveListSection.svelte';
	import type { ActiveListRow } from '#lib/components/data/active-state.ts';
	import { resolve } from '$app/paths';
	import { createListState, type UrlFiltersSchema } from '#lib/hooks/index.ts';
	import { MemberFilterField } from '#lib/features/users/member-filter.ts';
	import SortMenu from '#lib/components/data/SortMenu.svelte';
	import ListRegister from '#lib/components/data/ListRegister.svelte';
	import type { RegisterColumn } from '#lib/components/data/list-register-columns.ts';
	import type { ListSort } from '#lib/hooks/use-list-sort.svelte.ts';
	import { staticList } from './static-list';
	import ActionFooter from '#lib/components/form/ActionFooter.svelte';
	import { OwnerField, TextField } from '#lib/components/form/index.ts';
	import { DataTable } from '#lib/components/data/data-table/index.ts';
	import { ChangedElsewhere, LoadingState } from '#lib/components/feedback/index.ts';
	import OpenBillsSettlement from '#lib/components/form/OpenBillsSettlement.svelte';
	import { setQueryClientContext } from '@tanstack/svelte-query';
	import { renderQueryClient } from '#lib/api/query-client.ts';
	import {
		ApplicationRows,
		ApplyCreditSheet,
		CreditToApply,
		ReceiptRefunds,
		RecordReceiptSheet,
		RecordRefundSheet
	} from '#lib/features/credit/credit-screens.ts';
	import { creditKey } from '#lib/features/credit/index.ts';
	import type { ApplicationRow } from '#lib/features/credit/view-models.ts';
	import MissingFieldsTray from '#lib/components/feedback/MissingFieldsTray.svelte';
	import SettlingTray from '#lib/components/feedback/SettlingTray.svelte';
	import MissingFieldNote from '#lib/components/feedback/MissingFieldNote.svelte';
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import LazyPage from '#lib/components/layout/LazyPage.svelte';
	import HandoverDialog from '#lib/components/data/HandoverDialog.svelte';
	import { HandoverTray } from '#lib/features/users/users-screens.ts';
	import BarColumns from '#lib/components/data/charts/BarColumns.svelte';
	import MfaCodeField from '#lib/components/form/MfaCodeField.svelte';
	import StepUpField from '#lib/components/form/StepUpField.svelte';
	import { QrCode, RecoveryCodes } from '#lib/features/auth/auth-screens.ts';
	import PickTable from '#lib/components/data/PickTable.svelte';
	import LinesTable from '#lib/components/data/LinesTable.svelte';
	import type { HandoverConfig } from '#lib/components/data/handover-config.ts';
	import TransferResult from '#lib/components/data/TransferResult.svelte';
	import IsoBox from '#lib/components/world/IsoBox.svelte';
	import WorldName from '#lib/components/world/WorldName.svelte';
	import WorldStage from '#lib/components/world/WorldStage.svelte';
	import WorldVehicle from '#lib/components/world/WorldVehicle.svelte';
	import { boxAt, strip } from '#lib/components/world/iso.ts';
	import AuthArt from '#lib/layouts/AuthArt.svelte';
	import ScrollCue from '#lib/layouts/ScrollCue.svelte';
	import LegalLinksWithSupport from '#lib/layouts/LegalLinksWithSupport.svelte';
	import ContactSupportLink from '#lib/components/feedback/ContactSupportLink.svelte';
	import { LEGAL_DOCUMENTS, LegalDocument } from '#lib/features/legal/index.ts';
	import { createOverflowScroll } from '#lib/layouts/overflow-scroll.svelte.ts';
	import { segmentedItem, segmentedTrack } from '#lib/components/ui/segmented/segmented.ts';
	import { cn } from '#lib/utils/cn.ts';
	import {
		AppPebble,
		Button,
		DescriptionList,
		EmptyState,
		StatCard,
		StatusPill
	} from '#lib/components/ui/index.ts';
	import { FileText, Inbox, ShoppingCart, Users } from '#lib/icons/index.ts';
	import { APP_ICONS } from '#lib/config/nav-icons.ts';
	import { EXPORT_ACCESS, NAV_ROUTES } from '#lib/config/nav.ts';
	import { P } from '#lib/features/auth/index.ts';
	import ContactActions from '#lib/components/data/ContactActions.svelte';
	import CatalogueSection, { row } from './CatalogueSection.svelte';
	import { catalogueCaps } from './catalogue-caps.ts';

	let search = $state('');
	let status = $state<string | null>('open');
	let page = $state(2);
	let pillValue = $state('pending');
	// a viewer who may import suppliers and the team, so ImportAction shows (it guards itself)
	const importerCaps = catalogueCaps([P.purchaseSuppliersImport, P.identityUsersImport]);
	// ExportAction guards itself too: a viewer who may export, and a request that never answers
	const exporterCaps = catalogueCaps([P.purchaseJobworkExport]);
	const sampleFile = (format: 'csv' | 'xlsx', label: string) => ({
		key: format,
		label,
		format,
		op: 'POST /v1/purchase/job-work-returns/export' as const,
		request: () => new Promise<{ id: string }>(() => {})
	});
	// a row of views too long for its box: the scroll cue
	const cueDemo = createOverflowScroll();
	const cueRowId = $props.id();

	const bars = [
		{ key: 'apr', value: 4, label: 'Apr', text: '4' },
		{ key: 'may', value: 9, label: 'May', text: '9' },
		{ key: 'jun', value: 6, label: 'Jun', text: '6' }
	];
	const statuses = ['active', 'pending', 'overdue', 'closed', 'new'] as const;
	// ActiveListSection: two accounts, one switched off
	const activeRows: ActiveListRow[] = [
		{
			id: 'a1',
			title: 'Main account',
			sub: 'HDFC Bank, Andheri · HDFC0001234 · XXXX1234',
			active: true
		},
		{ id: 'a2', title: 'Old account', sub: 'SBI · SBIN0000001 · XXXX9876', active: false }
	];
	const pillOptions = [
		{ value: 'pending', label: 'Pending', variant: 'warning' as const },
		{ value: 'active', label: 'Active', variant: 'success' as const },
		{ value: 'closed', label: 'Closed', variant: 'neutral' as const }
	];
	const chipOptions = [
		{ value: 'open', label: 'Open', count: 7 },
		{ value: 'done', label: 'Done', count: 24 },
		{ value: 'held', label: 'On hold' }
	];
	const details = [
		{ label: 'Customer', value: 'Sharma Medical Hall' },
		{ label: 'Order number', value: 'ORD-1042', mono: true },
		{ label: 'Delivery note', value: null },
		{
			label: 'Remarks',
			value: 'Deliver before noon.\nCall the shop first.',
			multiline: true,
			span: 2 as const
		}
	];
	const TOOLBAR_LIST_KEY = 'styleguide.demo';
	const toolbarFields: FilterBarField[] = [
		{
			key: 'stage',
			label: 'Stage',
			type: 'select',
			options: [
				{ value: 'new', label: 'New' },
				{ value: 'contacted', label: 'Contacted' }
			]
		},
		// rupees typed, paise in the URL (`amount_min`, `amount_max`)
		{ key: 'amount', label: 'Amount', type: 'amount-range' },
		// one whole number in range
		{
			key: 'expiring_within_days',
			label: 'Expiring within (days)',
			type: 'number',
			min: 1,
			max: 365
		},
		// one day, YYYY-MM-DD
		{ key: 'not_contacted_since', label: 'Not contacted since', type: 'date' },
		// typed places become chips
		{ key: 'city', label: 'City', type: 'multi-select', freeEntry: true },
		// page state: the feature's member field, injected (a component never imports a feature)
		{
			key: 'owner',
			label: 'Owner',
			type: 'member',
			member: { component: MemberFilterField, multiple: false }
		}
	];
	type ToolbarUrl = {
		stage?: string;
		amount_min?: string;
		amount_max?: string;
		expiring_within_days?: string;
		not_contacted_since?: string;
		city: string[];
	};
	const TOOLBAR_URL_FILTERS: UrlFiltersSchema<ToolbarUrl> = {
		stage: { type: 'string', label: 'Stage' },
		amount_min: { type: 'string', label: 'Amount from' },
		amount_max: { type: 'string', label: 'Amount to' },
		expiring_within_days: { type: 'string', label: 'Expiring within (days)' },
		not_contacted_since: { type: 'string', label: 'Not contacted since' },
		city: { type: 'string[]', label: 'City' }
	};
	// one list's state from its config (createListState): the URL filters, the member page filter and the sort
	const toolbarList = createListState<ToolbarUrl, { owner?: string }>({
		key: TOOLBAR_LIST_KEY,
		fields: toolbarFields,
		url: TOOLBAR_URL_FILTERS,
		accept: filterAccept(toolbarFields),
		page: { owner: { type: 'string', label: 'Owner', member: true } },
		// the list's offered orders (Go's closed set, `sort=key:dir`); the default stays out of the URL
		sort: {
			options: [
				{ value: 'created:desc', label: 'Newest first' },
				{ value: 'created:asc', label: 'Oldest first' },
				{ value: 'name:asc', label: 'Name A to Z' }
			]
		}
	});
	const toolbarFilters = toolbarList.filters;
	const toolbarPageFilters = toolbarList.page;
	const toolbarSort = toolbarList.sort;
	let ownerChip = $state<PageFilterChip | null>({
		key: 'owner',
		label: 'Owner',
		value: 'Asha Rao',
		onRemove: () => (ownerChip = null)
	});

	// static stand-ins for a keyset-paged list in each of its states (no query behind them)
	type DemoRow = { id: string; title: string };
	const pagedStates = (['pending', 'error', 'empty', 'ready'] as const).map((state) =>
		staticList<DemoRow>([{ id: '1', title: 'Callback: Sharma Medical Hall' }], state)
	);
	// OwnerField: a static picker (no search behind it) and a value
	let ownerValue = $state('');
	const ownerPicker = {
		setQuery: () => {},
		options: [
			{ value: 'a', label: 'Asha Rao' },
			{ value: 'b', label: 'Bilal Khan' }
		],
		loading: false,
		failed: false,
		emptyState: 'No team member matches'
	};
	// HandoverTray: the states worth seeing (running, needs an owner with names, needs attention with its retry)
	const demoNames = (id: string | undefined) =>
		id === 'm-receiver' ? 'Asha Rao' : id === 'm-lead' ? 'Dev Mehta' : '';
	const handoverNeedsAttention = {
		id: 'demo-needs-attention',
		status: 'needs_attention' as const,
		requests_cancelled: 0,
		reports: { moved: 0, skipped: 0 },
		work: [
			{ kind: 'leads' as const, to: 'm-receiver', chosen: 'manager' as const, assigned: 9, left: 0 }
		]
	};
	const handoverRunning = {
		id: 'demo-running',
		status: 'running' as const,
		requests_cancelled: 1,
		reports: { moved: 2, skipped: 0 },
		work: [{ kind: 'leads' as const, chosen: 'auto' as const, assigned: 40, left: 0 }]
	};
	const handoverNeedsOwner = {
		id: 'demo-needs-owner',
		status: 'needs_owner' as const,
		requests_cancelled: 0,
		reports: { to: 'm-lead', moved: 1, skipped: 1 },
		work: [
			{
				kind: 'leads' as const,
				to: 'm-receiver',
				chosen: 'manager' as const,
				assigned: 12,
				left: 0
			},
			{ kind: 'tasks' as const, chosen: 'fallback' as const, assigned: 0, left: 4 }
		]
	};

	const related = [
		{ href: '/styleguide?related=lead', label: 'Lead: Sharma Medical Hall', app: 'leads' as const },
		{ href: '/styleguide?related=stock', label: 'Stock reservation', app: 'stock' as const }
	];

	// a transfer's result, both ways it ends
	const moved = { message: '12 leads reassigned', variant: 'success' as const, skipped: [] };
	const partly = {
		message: '10 leads reassigned, 2 stayed where they were',
		variant: 'warning' as const,
		skipped: [
			{ name: 'Sharma Medical Hall', why: 'Moved to someone else since you picked it.' },
			{ name: 'Gupta Pharma', why: 'No longer in your scope.' }
		]
	};
	// the one handover dialog, on a demo config: no API call, the run "moves" what was asked
	// EditableCell in a table row: the Review step's cell. A second row shows the error state, a third a note (what an
	// import did with the value)
	type ReviewRow = { id: string; email: string; error: string | null; hint?: string };
	let reviewRows = $state<ReviewRow[]>([
		{ id: '17', email: 'asha@example.test', error: null },
		{ id: '18', email: 'ravi.example.test', error: 'Not an email address.' },
		{
			id: '19',
			email: 'meera@@example.test',
			error: null,
			hint: 'Email was not valid and is left empty.'
		}
	]);
	const reviewColumns: DataTableColumn<ReviewRow>[] = [
		{ id: 'row', header: 'Row', accessor: (r) => r.id, primary: true },
		{ id: 'email', header: 'Email', cell: emailCell }
	];

	let handoverOpen = $state(false);
	let applyOpen = $state(false);
	let receiptOpen = $state(false);
	let refundOpen = $state(false);
	const refundsOfReceipt = [
		{
			id: 'rf-1',
			number: 'RFD-0001',
			amount_paise: 150_000,
			method: 'neft' as const,
			reference: 'UTR 4471',
			refunded_on: '2026-12-10',
			reversed_by_id: 'rf-2'
		},
		{
			id: 'rf-2',
			amount_paise: 150_000,
			method: 'neft' as const,
			reference: 'UTR 4471',
			refunded_on: '2026-12-11',
			reverses_id: 'rf-1',
			reason: 'Paid to the wrong account'
		},
		{
			id: 'rf-3',
			number: 'RFD-0002',
			amount_paise: 50_000,
			method: 'upi' as const,
			reference: '',
			refunded_on: '2026-12-12'
		}
	];
	// the credit pieces read and write through a client: the catalogue has its own, seeded with the answer a query would get
	const catalogueClient = renderQueryClient();
	setQueryClientContext(catalogueClient);
	catalogueClient.setQueryData(creditKey('supplier', 'credits', 'sample-supplier'), {
		credit_to_apply_paise: 8_000_000,
		credits: [
			{
				source_kind: 'payment',
				source_id: 'p1',
				number: 'PAY-0007',
				date: '2026-11-07',
				available_paise: 5_000_000
			},
			{
				source_kind: 'opening',
				source_id: 'o1',
				number: '',
				date: '2026-04-01',
				available_paise: 3_000_000
			}
		]
	});
	const creditRows: ApplicationRow[] = [
		{
			id: 'a1',
			source: { kind: 'payment', id: 'p1', label: 'Payment PAY-0007' },
			target: { kind: 'bill', id: 'b1', label: 'Bill PB-0007' },
			amountPaise: 3_000_000,
			appliedOn: '2026-12-05',
			by: 'Asha Rao'
		},
		{
			id: 'a2',
			source: { kind: 'payment', id: 'p1', label: 'Payment PAY-0007' },
			target: { kind: 'opening', id: 'b2', label: 'Opening balance OB-0001' },
			amountPaise: 1_000_000,
			appliedOn: '2026-12-02',
			by: 'LeadKart support',
			undone: { on: '2026-12-03', reason: 'Set against the wrong bill', by: 'Asha Rao' }
		}
	];
	let settleLines = $state([
		{ kind: 'bill' as const, id: 'b1', amount_rupees: 0 },
		{ kind: 'opening' as const, id: 'b2', amount_rupees: 0 }
	]);
	const openBills = {
		data: [
			{
				id: 'b1',
				kind: 'bill' as const,
				number: 'PB-0007',
				reference: 'INV-88',
				due_on: '2026-12-05',
				bill_date: '2026-11-05',
				outstanding_paise: 3_000_000
			},
			{
				id: 'b2',
				kind: 'opening' as const,
				number: 'OB-0001',
				due_on: '2026-12-20',
				bill_date: '2026-04-01',
				outstanding_paise: 1_250_000
			}
		],
		isPending: false,
		isError: false,
		error: null,
		refetch: () => Promise.resolve()
	};
	// PickTable: a fake one-page list, acting on what is ticked or on all
	let picked = $state('Nothing picked yet');
	const pickRows = [
		{ id: 'p1', name: 'Asha Verma' },
		{ id: 'p2', name: 'Ravi Nair' },
		{ id: 'p3', name: 'Karan Thakur' }
	];
	const pickList = staticList(pickRows);
	// ListRegister: a register of bills, sorted by Go (here a stand-in sort), totals of the shown rows
	const registerBills = staticList([
		{ id: 'r1', party: 'Shree Medicos', city: 'Indore', amount: 1_850_000 },
		{ id: 'r2', party: 'Apna Chemist', city: 'Bhopal', amount: 425_050 },
		{ id: 'r3', party: 'Care Pharma', city: 'Ujjain', amount: 99_900 }
	]);
	const registerColumns: RegisterColumn<(typeof registerBills.items)[number]>[] = [
		{ id: 'party', header: 'Party', cell: (b) => b.party, sortValue: 'party:asc' },
		{ id: 'city', header: 'City', cell: (b) => b.city },
		{
			id: 'amount',
			header: 'Amount',
			cell: (b) => b.amount,
			align: 'end',
			money: true,
			total: true,
			sortValue: 'amount:desc'
		}
	];
	const REGISTER_SORTS = {
		options: [
			{ value: 'party:asc', label: 'Party A to Z' },
			{ value: 'party:desc', label: 'Party Z to A' },
			{ value: 'amount:desc', label: 'Largest first' }
		]
	} as const;
	let registerSortValue = $state<string>('party:asc');
	const registerSort: ListSort = {
		spec: REGISTER_SORTS,
		get value() {
			return registerSortValue;
		},
		get label() {
			return REGISTER_SORTS.options.find((o) => o.value === registerSortValue)?.label ?? '';
		},
		set: (v) => (registerSortValue = v),
		applied: () => {}
	};
	let registerShown = $state(['party', 'city', 'amount']);
	const demoHandover: HandoverConfig<{ moved: number }, { id: string; name: string }> = {
		noun: { one: 'lead', other: 'leads' },
		formId: 'styleguide-handover',
		errorLines: {},
		useMutation: () => ({
			mutateAsync: async (vars) => ({ moved: vars.ids?.length ?? 12 }),
			reset: () => {}
		}),
		usePicker: () => ({
			setQuery: () => {},
			options: [
				{ value: 'm-asha', label: 'Asha Verma' },
				{ value: 'm-ravi', label: 'Ravi Nair' }
			],
			loading: false,
			failed: false,
			emptyState: 'Type at least two characters'
		}),
		summarise: (result) => ({
			message: `${result.moved} leads reassigned`,
			variant: 'success',
			skipped: []
		})
	};

	// a lazy page whose chunk never arrives: its failure, with Try again
	const neverArrives = (): Promise<{ default: typeof EmptyState }> =>
		Promise.reject(new TypeError('Failed to fetch dynamically imported module'));
</script>

{#snippet emailCell(r: ReviewRow)}
	<EditableCell
		label="Edit email, row {r.id}"
		value={r.email}
		error={r.error}
		hint={r.hint}
		onSave={(next) =>
			(reviewRows = reviewRows.map((x) =>
				x.id === r.id ? { ...x, email: next, error: null, hint: undefined } : x
			))}
	>
		{#snippet editor({ value, set })}
			<TextField label="Email" format="email" {value} oninput={(e) => set(e.currentTarget.value)} />
		{/snippet}
	</EditableCell>
{/snippet}

{#snippet pagedRow(r: DemoRow)}
	<ListRow>
		{#snippet title()}{r.title}{/snippet}
		{#snippet sub()}Tomorrow, 10:00 am{/snippet}
	</ListRow>
{/snippet}

<CatalogueSection id="patterns" title="Patterns" panel>
	<p class="body-base text-muted-foreground">
		The shell, dock and tab bar are the fixture <code>/styleguide/shell</code>; the app frame,
		section nav and widget grid are <code>/styleguide/layout</code>.
	</p>

	{@render row('StatCard', 'Default, with a delta, with a status accent, and loading.')}
	<div class="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
		<StatCard
			label="Open orders"
			value="42"
			timeframe="Right now"
			icon={ShoppingCart}
			accent="primary"
		/>
		<StatCard
			label="Sales"
			value="₹ 8,24,000"
			timeframe="This month"
			comparison="vs last month"
			delta={{ value: 12.5, period: 'vs last month' }}
			icon={Users}
		/>
		<StatCard
			label="Overdue payments"
			value="3"
			timeframe="Today"
			hint="Customers past their credit days"
			icon={FileText}
			accent="danger"
		/>
		<StatCard label="Leads" value="0" timeframe="Today" loading />
	</div>

	{@render row('BarColumns', 'A series as columns with values and names, and the compact spark.')}
	<div class="stack max-w-xl">
		<BarColumns items={bars} />
		<BarColumns compact items={bars} />
	</div>

	{@render row(
		'StatusPill',
		'Every status the built-in map knows, then the picker (open it, choose one).'
	)}
	<div class="flex flex-wrap items-center gap-3">
		{#each statuses as s (s)}
			<StatusPill value={s} />
		{/each}
		<StatusPill value={pillValue} options={pillOptions} onChange={(v) => (pillValue = v)} />
		<StatusPill value="active" options={pillOptions} onChange={() => {}} disabled />
	</div>

	{@render row(
		'ContactActions',
		'Call and WhatsApp in one tap: a row (small) and a record header (medium); a number a phone cannot call shows nothing.'
	)}
	<div class="flex flex-wrap items-center gap-3">
		<ContactActions phone="+919812345678" name="Asha Rao" whatsappText="Hello Asha" />
		<ContactActions size="md" phone="+919812345678" name="Asha Rao" whatsappText="Hello Asha" />
	</div>

	{@render row('AppPebble', 'The app colours: one pebble per app.')}
	<div class="flex flex-wrap items-center gap-3">
		{#each Object.keys(APP_ICONS) as key (key)}
			<AppPebble
				app={key as keyof typeof APP_ICONS}
				icon={APP_ICONS[key as keyof typeof APP_ICONS]}
				size="md"
			/>
		{/each}
	</div>

	{@render row('EmptyState', 'An icon and a caption, with and without the action.')}
	<div class="grid gap-4 md:grid-cols-2">
		<EmptyState icon={Inbox} title="No orders yet" description="Orders you place show up here." />
		<EmptyState icon={Inbox} title="No matches" description="Try another filter.">
			{#snippet action()}
				<Button variant="secondary">Clear filters</Button>
			{/snippet}
		</EmptyState>
	</div>

	{@render row(
		'LoadingState',
		'A part of the page still loading: an announced status over a skeleton (QueryState pending, a lazy page).'
	)}
	<LoadingState label="Loading orders" />

	{@render row(
		'LazyPage',
		'A page (or a card) fetched as it opens: loading, then the page; a chunk that fails says so with Try again.'
	)}
	<div class="grid gap-4 sm:grid-cols-2">
		<LazyPage
			load={() => Promise.resolve({ default: EmptyState })}
			props={{ icon: Inbox, title: 'The page arrived' }}
			noun="the import"
		/>
		<LazyPage
			load={neverArrives}
			props={{ icon: Inbox, title: 'Never arrives' }}
			noun="the import"
		/>
	</div>

	{@render row('DescriptionList', 'Plain, monospace, empty (shows the em dash) and multiline.')}
	<DescriptionList items={details} cols={2} />

	{@render row(
		'EditableCell (in-place edit inside a DataTable cell; Enter saves, Escape cancels; an error, or a note)'
	)}
	<DataTable
		columns={reviewColumns}
		data={reviewRows}
		getRowId={(r) => r.id}
		noun="rows"
		caption="Import review"
	/>

	{@render row('IdentityCell and IdChip')}
	<div class="flex flex-wrap items-center gap-6">
		<IdentityCell name="Asha Verma" subtitle="Sales manager" size="md" />
		<IdentityCell name="Ravi Nair" size="sm" />
		<IdChip value="3f2c9d6e-1b7a-4c3d-9e51-0a8f6d2b7c41" label="Order id" />
	</div>

	{@render row(
		'ListRow',
		'Plain, a link and a button; a long title never pushes the amount out, or (wrap) the title takes two lines; (wrap="all") the sub-line too.'
	)}
	<div class="stack stack-tight">
		{#each [{ t: 'Sharma Medical Hall and Sons Distributors', s: 'Order 1042', a: '₹ 1,24,000.00' }, { t: 'Gupta Pharma', s: 'Order 1041', a: '₹ 8,250.00' }] as r, i (r.s)}
			<ListRow
				href={i === 0 ? '/styleguide?row=1' : undefined}
				onclick={i === 1 ? () => {} : undefined}
			>
				{#snippet leading()}<AppPebble app="orders" icon={APP_ICONS.orders} size="sm" />{/snippet}
				{#snippet title()}{r.t}{/snippet}
				{#snippet sub()}{r.s}{/snippet}
				{#snippet meta()}Due in 5 days{/snippet}
				{#snippet amount()}{r.a}{/snippet}
			</ListRow>
		{/each}
		<div class="max-w-xs">
			<ListRow wrap="all">
				{#snippet title()}Sharma Medical Hall and Sons Distributors{/snippet}
				{#snippet sub()}The GSTIN is missing, so this customer cannot be invoiced{/snippet}
			</ListRow>
		</div>
	</div>

	{@render row(
		'StatusListRow',
		'One request as a row: the title, why and when, and a status badge (every kind of approval, staff queues).'
	)}
	<div class="stack stack-tight">
		<StatusListRow
			row={{
				id: 'r1',
				title: 'QT-0935 · Gupta Medical',
				sub: 'Asha Verma: 8% off, limit 5%',
				meta: '12 Nov 2026, 10:30 am',
				stateLabel: 'Pending',
				stateVariant: 'warning'
			}}
		/>
		<StatusListRow
			row={{
				id: 'r2',
				title: 'asha.verma@example.in',
				sub: 'Changed my work email',
				meta: '11 Nov 2026, 4:05 pm',
				stateLabel: 'Approved',
				stateVariant: 'success'
			}}
			current
		/>
	</div>

	{@render row(
		'ActiveListSection',
		"A settings list of records switched off, never deleted (bank accounts, GST rates): the heading with its add action, one intro line, a row per record with its Active / Inactive pill and, for a manager, its Deactivate / Reactivate; empty, the section's own EmptyState."
	)}
	<div class="grid gap-4 md:grid-cols-2">
		<ActiveListSection
			title="Bank accounts"
			intro="Cheques are deposited into one of these."
			query={{ isPending: false, isError: false, error: null, data: activeRows }}
			noun="bank accounts"
			rows={(items) => items}
			manage
			addLabel="Add account"
			onAdd={() => {}}
			onToggle={() => {}}
			empty={() => ({ icon: Inbox, title: 'No bank account yet', description: 'Add one.' })}
		/>
		<ActiveListSection
			title="GST rates"
			intro="A product's GST is picked from these."
			query={{ isPending: false, isError: false, error: null, data: [] as ActiveListRow[] }}
			noun="GST rates"
			rows={(items) => items}
			manage={false}
			addLabel="Add rate"
			onAdd={() => {}}
			onToggle={() => {}}
			empty={() => ({
				icon: Inbox,
				title: 'No GST rate yet',
				description: 'An administrator adds the rates your products are sold at.'
			})}
		/>
	</div>

	{@render row(
		'OneTimeSecret',
		'A credential shown once (a reset password, a new company admin): a hand-over tray, the value in a trough and a copy button, announced when it appears.'
	)}
	<div class="max-w-md">
		<OneTimeSecret value="Calm-Otter-Basil-9027" copyLabel="Copy temporary password">
			Shown only now. Give it to Asha Verma by phone, then close this. It cannot be shown again, and
			it works for 24 hours.
		</OneTimeSecret>
	</div>

	{@render row(
		'QrCode, MfaCodeField, StepUpField, RecoveryCodes',
		'Two-step sign-in: the code to scan (dark on light in both modes), the field a code is typed into (and as "Confirm it\'s you" inside a dialog), and the recovery codes shown once with Copy and Download.'
	)}
	<div class="stack max-w-(--size-auth-card)">
		<QrCode value="otpauth://totp/LeadKart:asha?secret=JBSWY3DPEHPK3PXP" label="Sample code" />
		<MfaCodeField allowRecovery />
		<StepUpField stepUp={{ needed: true, error: null, code: '' }} />
		<RecoveryCodes codes={['k7m2p-9qrsa', 'b3n4c-5d6ef', 'h2j3k-4m5np', 'q6r7s-2t3uv']} />
	</div>

	{@render row(
		'PagedList',
		'Every keyset-paged list (ListPane, PagedTimeline, the lists under a record): loading, failed with a retry, empty, and rows with the load-more footer.'
	)}
	<div class="grid gap-4 md:grid-cols-2">
		{#each pagedStates as list (list.state)}
			<PagedList
				{list}
				noun="reminders"
				empty={{ icon: Inbox, title: 'Nothing pending', description: 'No reminder is waiting.' }}
				rowKey={(r) => r.id}
				row={pagedRow}
			/>
		{/each}
	</div>

	{@render row(
		'PaneHeader',
		"The head of an app's list pane (ListPane, the targets list and grid): the app's pebble, the heading and its action, then what stays above the rows."
	)}
	<div class="border-border rounded-control max-w-md overflow-hidden border">
		<PaneHeader app="leads" title="Leads">
			{#snippet action()}<Button size="sm">Add lead</Button>{/snippet}
		</PaneHeader>
	</div>

	{@render row('LinkedRecords')}
	<LinkedRecords items={related} label="Related records" />

	{@render row(
		'ImportAction',
		"An app's way into its import page, beside its primary action: Import, or what the app brings in."
	)}
	<div class="flex flex-wrap gap-2">
		<ImportAction
			route={NAV_ROUTES.purchaseImport}
			caps={importerCaps}
			inTenantContext={false}
			href={resolve('/(app)/purchase/import/suppliers')}
		/>
		<ImportAction
			route={NAV_ROUTES.teamImport}
			caps={importerCaps}
			inTenantContext={false}
			label="Import team"
			href={resolve('/(app)/settings/users/import')}
		/>
	</div>

	{@render row(
		'ExportAction',
		"A list's way to take its rows out as a file: one file is a button, several are a menu."
	)}
	<div class="flex flex-wrap gap-2">
		<ExportAction
			access={EXPORT_ACCESS.jobwork}
			caps={exporterCaps}
			inTenantContext={false}
			files={[sampleFile('csv', 'CSV')]}
		/>
		<ExportAction
			access={EXPORT_ACCESS.jobwork}
			caps={exporterCaps}
			inTenantContext={false}
			files={[sampleFile('csv', 'CSV'), sampleFile('xlsx', 'Excel')]}
		/>
	</div>

	{@render row(
		'OwnerField',
		'The "pick a member" field of every hand-over: a typeahead over the members Go would accept; one banner when the search failed.'
	)}
	<div class="flex max-w-md flex-col gap-3">
		<OwnerField
			label="New owner"
			name="owner-demo"
			picker={ownerPicker}
			value={ownerValue}
			onValueChange={(v) => (ownerValue = v)}
			hint="Must be able to work leads and tasks."
		/>
		<OwnerField
			label="New owner (search failed)"
			name="owner-failed-demo"
			picker={{ ...ownerPicker, failed: true }}
			value=""
			onValueChange={() => {}}
		/>
	</div>

	{@render row(
		'HandoverTray',
		"What became of a deactivated member's work, per kind and by new owner: running, done, needs an owner, or needs attention with a retry (ADR 0077)."
	)}
	<div class="flex max-w-md flex-col gap-3">
		<HandoverTray handover={handoverRunning} />
		<HandoverTray handover={handoverNeedsOwner} nameOf={demoNames} />
		<HandoverTray handover={handoverNeedsAttention} nameOf={demoNames} onRetry={() => {}} />
	</div>

	{@render row(
		'LinesTable',
		'The lines of a saved document, read-only: the item and its small line, figures at the end, the record’s own totals under.'
	)}
	<LinesTable
		heading="Lines of this order"
		columns={[
			{ label: 'Item' },
			{ label: 'Qty', figure: true },
			{ label: 'Price', figure: true },
			{ label: 'Amount', figure: true }
		]}
		rows={[
			[{ text: 'Paracetamol 500 mg', sub: 'PCM-500' }, 100, '₹12.50', '₹1,250.00'],
			[{ text: 'Amoxicillin 250 mg', sub: 'AMX-250' }, 40, '₹48.00', '₹1,920.00']
		]}
		footer={[
			{ label: 'GST', value: '₹380.40' },
			{ label: 'Total', value: '₹3,550.40', strong: true }
		]}
		testId="styleguide-lines-table"
	/>

	{@render row(
		'ListToolbar',
		"The list pane's toolbar in every app: search, the Filters toggle, the sort menu, the filter bar and the chips (a page-state chip like Owner too)."
	)}
	<ListToolbar
		sort={toolbarSort}
		pageFilters={toolbarPageFilters}
		search={{ value: search, onSearch: (q) => (search = q), label: 'Search leads by name' }}
		fields={toolbarFields}
		urlFilters={toolbarFilters}
		chips={ownerChip ? [ownerChip] : []}
	/>

	<!-- SearchInput is drawn once, inside the ListToolbar above -->
	{@render row(
		'ListRegister',
		"The register layout of a list (the accounts lists): a header sorts by the column's offered sort, a second click its pair; a column Go offers no sort for has no button. Columns shows and hides columns; the footer counts and totals the shown rows only."
	)}
	<div data-testid="styleguide-list-register">
		<ListRegister
			list={registerBills}
			columns={registerColumns}
			sort={registerSort}
			visibleColumns={registerShown}
			onColumnsChange={(ids) => (registerShown = ids)}
			rowHref={() => '#list-register'}
			noun="bills"
			caption="Bills register"
		/>
	</div>
	{@render row(
		'SortMenu',
		'The order of a list: the options Go offers, the current one checked; the trigger says the order in use. In the URL as sort=key:dir, never the default.'
	)}
	<div data-testid="styleguide-sort-menu"><SortMenu sort={toolbarSort} /></div>
	{@render row('StatusChips and Pagination')}
	<div class="stack stack-tight">
		<StatusChips
			label="Order status"
			options={chipOptions}
			value={status}
			onChange={(v) => (status = v)}
		/>
		<Pagination {page} pageCount={9} onChange={(p) => (page = p)} label="Order pages" />
	</div>

	{@render row(
		'IsoBox (the world)',
		'The one box the Home campus and the sign-in panel are drawn from: three faces, one token colour, the walls shaded by dark overlays so every colour stays opaque.'
	)}
	<svg
		viewBox="0 0 320 130"
		role="img"
		aria-label="Three isometric boxes in the app colours"
		class="block h-auto w-full max-w-md"
	>
		<IsoBox box={{ x: 80, y: 110, a: 50, b: 40, h: 40 }} fill="var(--app-orders)" />
		<IsoBox box={{ x: 160, y: 110, a: 50, b: 40, h: 60 }} fill="var(--app-stock)" />
		<IsoBox box={{ x: 240, y: 110, a: 50, b: 40, h: 24 }} fill="var(--card)" />
	</svg>

	{@render row(
		'WorldStage, WorldName, WorldVehicle (the living world)',
		'A place named on a clay tag at a fixed text size; a van and a field rep driving their road (transform-only, still under reduced motion). Below: the sign-in scene (AuthArt).'
	)}
	<WorldStage width={320} height={150} class="h-52 w-full max-w-md">
		<polygon points={strip([60, 130], [260, 30], 10)} class="fill-muted" />
		<IsoBox box={boxAt([140, 62], 24, 24, 22)} />
		<IsoBox box={boxAt([140, 40], 24, 24, 4)} fill="var(--app-stock)" />
		<WorldVehicle from={[85, 112.5]} to={[235, 37.5]} duration={16} />
		<WorldVehicle
			kind="bike"
			from={[245, 42.5]}
			to={[95, 117.5]}
			accent="var(--app-team)"
			duration={20}
		/>
		{#snippet names()}
			<WorldName at={[140, 36]} anchor="b" text="Godown" />
			<WorldName
				at={[245, 19.5]}
				anchor="b"
				text="Field rep"
				ride={{ from: [245, 42.5], via: [170, 80], to: [95, 117.5], duration: 20, delay: 0 }}
			/>
		{/snippet}
	</WorldStage>
	<div class="relative h-52 w-full max-w-2xl"><AuthArt /></div>

	{@render row(
		'TransferResult and HandoverDialog',
		"What a bulk transfer did (all moved; some stayed, each named with why), and the one dialog that hands a leaver's work to a new owner (a demo config: nothing is sent)."
	)}
	<div class="grid gap-4 md:grid-cols-2">
		<div><TransferResult summary={moved} onDone={() => {}} /></div>
		<div><TransferResult summary={partly} onDone={() => {}} /></div>
	</div>
	<div>
		<Button variant="secondary" onclick={() => (handoverOpen = true)}>Reassign leads</Button>
	</div>
	<HandoverDialog
		bind:open={handoverOpen}
		onOpenChange={(next) => (handoverOpen = next)}
		config={demoHandover}
		selection={{ kind: 'member', membershipId: 'm-leaver', name: 'Karan Thakur' }}
		rows={[]}
	/>

	{@render row(
		'PickTable',
		'A table whose rows are ticked, with one action on the ticked rows and one on all of them (the hand-over panel, the activation list).'
	)}
	<div class="stack stack-tight">
		<PickTable
			list={pickList}
			columns={[{ id: 'name', header: 'Name', accessor: (r) => r.name }]}
			getRowId={(r) => r.id}
			resetKey="demo"
			noun="people"
			caption="People"
			rowLabel={(r) => r.name}
			mayAct
			selectedLabel={(count) => `Activate selected (${count})`}
			allLabel="Activate all"
			onPick={(ids) => (picked = ids.length ? `Picked ${ids.join(', ')}` : 'Picked all')}
		>
			{#snippet empty()}<EmptyState title="Nobody here" />{/snippet}
		</PickTable>
		<p class="text-meta text-muted-foreground">{picked}</p>
	</div>

	{@render row('ActionFooter', 'End-aligned, and spread (a destructive action at the start).')}
	<div class="stack stack-tight">
		<ActionFooter>
			<Button variant="ghost">Cancel</Button>
			<Button>Save</Button>
		</ActionFooter>
		<ActionFooter align="between">
			<Button variant="destructive">Delete</Button>
			<Button>Save</Button>
		</ActionFooter>
	</div>

	{@render row(
		'ChangedElsewhere',
		'The notice over a form whose saved record moved while it was being edited: the edits stay, saving replaces the other change, or the saved version is shown.'
	)}
	<div class="max-w-xl">
		<ChangedElsewhere noun="role" onReload={() => {}} />
	</div>

	{@render row(
		'SettlingTray',
		'What a record that settles by event says while it waits and when it fails (a dispatch, a goods receipt, a return): info while it moves, a warning with Try again once Go says it stalled, a danger tray with the reason when it failed; nothing once settled.'
	)}
	<div class="stack max-w-xl">
		<SettlingTray
			testId="sg-moving"
			moving
			waiting="The stock comes in once the receipt is confirmed."
		/>
		<SettlingTray testId="sg-stalled" moving stalled canRetry />
		<SettlingTray
			testId="sg-failed"
			failure="Line 2: A batch has expired: its stock can't be received, shipped or packed."
		/>
	</div>

	{@render row(
		'MissingFieldsTray',
		"What a record misses and what that blocks: amber when a gap stops work, calm when it only holds things up (quiet: always calm, as a prospect's gaps are); the record's own fill action beside it."
	)}
	<div class="grid max-w-3xl gap-4 md:grid-cols-2">
		<MissingFieldsTray
			kind="product"
			gaps={[
				{ field: 'hsn_code', blocks: ['quoting', 'invoicing'] },
				{ field: 'dosage_form', blocks: [] }
			]}
		>
			<Button size="sm" variant="secondary">Fill in</Button>
		</MissingFieldsTray>
		<MissingFieldsTray
			kind="company"
			title="Missing from the company profile"
			gaps={[{ field: 'pan', blocks: [] }]}
		/>
	</div>

	{@render row(
		'MissingFieldNote',
		'What an action Go refused for a missing field says: the field, the record and the action, with the way to the record for a caller who may open it.'
	)}
	<div class="max-w-xl">
		<MissingFieldNote
			missing={{
				kind: 'product',
				record_id: '3f2c9d6e-1b7a-4c3d-9e51-0a8f6d2b7c41',
				record_name: 'NEMOCIN 500 INJ',
				field: 'hsn_code',
				action: 'invoicing'
			}}
			caps={null}
			inTenantContext={false}
		/>
	</div>

	{@render row(
		'OpenBillsSettlement',
		"The one editor of the bills a payment settles, on either side: every open bill with the rupees put against it, Settle oldest first by Go's rule (at most 100 bills at a time), and what is left on account or beyond the amount."
	)}
	<div class="max-w-xl">
		<OpenBillsSettlement
			owing={openBills}
			bind:lines={settleLines}
			amountPaise={4_000_000}
			name="applications"
			emptyText="No bill is owing."
		/>
	</div>

	{@render row(
		'ApplyCreditSheet',
		"Set one credit (a payment, an opening credit, a return; a customer's receipt) against the bills of the same party: the open bills in the one settlement editor, Settle oldest first, and Apply. Opening it reads the bills of the party, so here it asks the catalogue's own server."
	)}
	<Button variant="secondary" onclick={() => (applyOpen = true)}>Open the sheet</Button>
	<ApplyCreditSheet
		side="supplier"
		bind:open={applyOpen}
		onOpenChange={(o) => (applyOpen = o)}
		party={{ id: 'sup-1', name: 'Alpha Labs' }}
		source={{ kind: 'payment', id: 'p1', number: 'PAY-0007', availablePaise: 5_000_000 }}
	/>

	{@render row(
		'RecordReceiptSheet',
		"The one way to record a customer's money: a token for an order, or a receipt set against open invoices and opening bills (oldest first, or by hand), what is left kept on account; a cheque hands over to the register. Opening it reads the customer's bills, so here it asks the catalogue's own server."
	)}
	<Button variant="secondary" onclick={() => (receiptOpen = true)}>Open the sheet</Button>
	<RecordReceiptSheet
		bind:open={receiptOpen}
		onOpenChange={(o) => (receiptOpen = o)}
		customer={{ lead_id: 'cust-1', name: 'Sharma Medicals' }}
	/>

	{@render row(
		'RecordRefundSheet',
		"Money paid back to a customer: what is on a receipt's account, or what an overpaid invoice holds (sent to its order). The amount starts at the most that can be paid back; Go refuses the rest on the amount, the day or in the banner."
	)}
	<Button variant="secondary" onclick={() => (refundOpen = true)}>Open the sheet</Button>
	<RecordRefundSheet
		bind:open={refundOpen}
		onOpenChange={(o) => (refundOpen = o)}
		from={{ kind: 'receipt', id: 'rcpt-1' }}
		customerName="Sharma Medicals"
		maxPaise={250_000}
	/>

	{@render row(
		'ReceiptRefunds',
		'The money paid back from a receipt: number, day, method and amount; an undone refund is struck through with its day and reason; a live one offers Undo to whoever may record payments.'
	)}
	<div class="max-w-xl">
		<ReceiptRefunds refunds={refundsOfReceipt} canUndo />
	</div>

	{@render row(
		'ApplicationRows',
		'What was set against what, on a payment, an opening credit, a return or a bill: the other document as a link, the amount, the day and who did it; an undone one is struck through with its day and reason.'
	)}
	<div class="max-w-xl">
		<ApplicationRows side="supplier" rows={creditRows} shows="target" canUndo onUndo={() => {}} />
	</div>

	{@render row(
		'CreditToApply',
		'The credit a supplier or customer holds and has not applied, one row per credit with what is left and Apply credit; a warning when a bill is overdue; nothing at zero.'
	)}
	<div class="grid max-w-3xl grid-cols-1 gap-4 md:grid-cols-2">
		<CreditToApply
			side="supplier"
			party={{ id: 'sample-supplier', name: 'Alpha Labs' }}
			overdue={false}
			canApply
		/>
		<CreditToApply
			side="supplier"
			party={{ id: 'sample-supplier', name: 'Alpha Labs' }}
			overdue
			canApply
		/>
	</div>

	{@render row(
		'DetailPane',
		'A record in a detail pane: name, meta line and badge, the body scrolling above the reserved footer row (never over it); a lone action holds the end edge.'
	)}
	<div class="grid grid-cols-1 gap-4 md:grid-cols-2">
		<div class="border-border rounded-card h-72 overflow-hidden border">
			<DetailPane>
				{#snippet title()}Sharma Medical Hall{/snippet}
				{#snippet meta()}<p>ORD-1042 · 12 Nov 2026</p>{/snippet}
				{#snippet badge()}<StatusPill value="pending" />{/snippet}
				<DescriptionList items={details} />
				{#snippet footer()}
					<Button variant="ghost">Cancel order</Button>
					<Button>Dispatch</Button>
				{/snippet}
			</DetailPane>
		</div>
		<div class="border-border rounded-card h-72 overflow-hidden border">
			<DetailPane>
				{#snippet title()}Area lead{/snippet}
				{#snippet meta()}<p>Hierarchy level 5</p>{/snippet}
				<p class="text-muted-foreground text-sm">One action: it sits at the end edge.</p>
				{#snippet footer()}<Button variant="ghost">Deactivate</Button>{/snippet}
			</DetailPane>
		</div>
	</div>

	{@render row(
		'ScrollCue',
		'A row that scrolls inside itself (createOverflowScroll: the dock, the section nav, the tab bar): every name whole; past an edge with more, the names fade under a clay arrow, and only there.'
	)}
	<div class="max-w-xs">
		<div
			class={cn(segmentedTrack, 'relative w-full')}
			data-scroll-back={cueDemo.back || undefined}
			data-scroll-forward={cueDemo.forward || undefined}
		>
			<ScrollCue scroll={cueDemo} side="back" controls={cueRowId} label="Show earlier views" />
			<div
				id={cueRowId}
				data-scroll-inside
				class="min-w-0 flex-1 overflow-x-auto"
				{@attach cueDemo.attach}
			>
				<div data-scroll-track class="flex w-max min-w-full gap-1">
					{#each ['All orders', 'Open', 'Done', 'On hold', 'Returned', 'Cancelled'] as view (view)}
						<button
							type="button"
							class={cn(segmentedItem, 'px-3 py-1.5 text-sm whitespace-nowrap')}
						>
							{view}
						</button>
					{/each}
				</div>
			</div>
			<ScrollCue scroll={cueDemo} side="forward" controls={cueRowId} label="Show more views" />
		</div>
	</div>
</CatalogueSection>

<CatalogueSection id="legal" title="Legal pages and support" panel>
	{@render row(
		'LegalLinks / LegalLinksWithSupport',
		'The one row of links to the legal pages (one per screen: it is a named landmark). The app footer renders LegalLinks bare (the account menu has Contact support); under the sign-in sheet (centred) and in the frame of the legal pages it is LegalLinksWithSupport, with Contact support last when a channel is configured (a sample here).'
	)}
	<LegalLinksWithSupport
		channel={{
			whatsapp: '919876543210',
			phone: '+919876543210',
			hours: 'Mon to Sat, 10 am to 7 pm IST'
		}}
	/>
	{@render row(
		'LegalDocument',
		'A legal page from its typed text (no markdown, no HTML): title, date, sections with paragraphs and lists. Nested here, so its title is an h2.'
	)}
	<LegalDocument document={LEGAL_DOCUMENTS.grievance} nested />
	{@render row(
		'ContactSupportLink and SupportSheet',
		'Contact support: a link to the WhatsApp chat (it works without JavaScript) that opens the support sheet (chat, call, hours); an error page passes its reference into the first message. Hidden when no channel is configured; a sample here.'
	)}
	<p class="text-meta">
		<ContactSupportLink
			reference="0b6f4c1e-8d2a-4c57-9a43-2f7e1d5b9c10"
			channel={{
				whatsapp: '919876543210',
				phone: '+919876543210',
				hours: 'Mon to Sat, 10 am to 7 pm IST'
			}}
		/>
	</p>
</CatalogueSection>
