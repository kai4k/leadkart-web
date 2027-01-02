<script lang="ts">
	/**
	 * The Purchase app: an AppFrame of section nav (Orders, Goods in, Bills, Payables, Payments, Returns, Suppliers,
	 * Packing material, Job work: each only for a person who may read it), the newest-first list of the open section and
	 * the record beside it. The route is `/purchase/{section}/{id?}`. Each section has one create action, shown only to a
	 * person who may do it; a section with a summary (Payables, Job work) shows it in the record pane until a record is
	 * opened. How a section's list and record work is its entry in `sections.ts`; this component is the frame over them.
	 */
	import ExportAction from '#lib/components/data/ExportAction.svelte';
	import { sheetFiles } from '#lib/hooks/use-export.svelte.ts';
	import { SavedViewsMenu } from '#lib/features/saved-views/index.ts';
	import { createNewParam } from '#lib/hooks/use-new-param.svelte.ts';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import type { ResolvedPathname } from '$app/types';
	import { untrack } from 'svelte';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import {
		ContactActions,
		filterAccept,
		ListPane,
		ListRow,
		ListToolbar
	} from '#lib/components/data/index.ts';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import { Badge, Button, EmptyState } from '#lib/components/ui/index.ts';
	import { NAV_ROUTES, canSee } from '#lib/config/nav.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import {
		createContactText,
		createListSearch,
		createListState,
		createPaneSelection,
		createUrlFilters,
		type UrlFilters,
		type UrlFiltersBase
	} from '#lib/hooks/index.ts';
	import { createBulkSelection } from '#lib/hooks/use-bulk-selection.svelte.ts';
	import { SEARCH_MAX } from '#lib/utils/search-text.ts';
	import { isUuid } from '#lib/utils/uuid.ts';
	import { Icon, Plus, ShoppingBag } from '#lib/icons/index.ts';
	import ImportAction from '#lib/components/data/ImportAction.svelte';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import { planReorder, type ReorderPlan } from '../bulk-reorder';
	import type { PaymentsMeta } from '../schemas';
	import { SUPPLIER_PAYMENTS_LIST, paymentListParams, supplierPaymentFields } from '../list-config';
	import { SECTION_EXPORTS, sectionRows, supplierOptionsQuery } from '../queries';
	import {
		filterFields,
		filterUrlKeys,
		filtersToQuery,
		NO_MATCH,
		searchToQuery,
		SECTION_FILTERS,
		SECTION_SEARCH,
		SECTIONS,
		sectionMeta,
		supplierFilterKeys,
		type PurchaseRowVm,
		type PurchaseSection
	} from '../view-models';
	import BulkReorderDialog from './BulkReorderDialog.svelte';
	import { SECTION_VIEWS } from './sections';
	import { PURCHASE_NAV_LABEL, purchaseViews } from '../views';

	let {
		section,
		id,
		opening = false
	}: { section: PurchaseSection; id?: string; opening?: boolean } = $props();

	const contactText = createContactText();
	const meta = $derived(sectionMeta(section));
	const view = $derived(SECTION_VIEWS[section]);
	// a section this person may not read (a typed link) is the same answer as one that does not exist
	const readable = $derived(
		SECTIONS.filter((s) => canSee(session.capabilities, NAV_ROUTES[s.navKey]))
	);
	const available = $derived(readable.some((s) => s.id === section));
	const mayCreate = $derived(Boolean(view.create && session.canAny(view.create.permission)));

	// the list and its filters are built for the section the page opened on; each section is its own route, so they are
	// rebuilt with the page. The filters live in the URL (Go's own query names), so a link keeps them.
	// svelte-ignore state_referenced_locally
	const filterDefs = SECTION_FILTERS[section];
	// svelte-ignore state_referenced_locally
	const fileExport = SECTION_EXPORTS[section];
	// svelte-ignore state_referenced_locally
	const supplierKeys = supplierFilterKeys(section);
	// the payments list is the framework's: its sorts, filters and search come from its config; the others keep the
	// section's own filters (`SECTION_FILTERS`)
	// svelte-ignore state_referenced_locally
	const listState = section === 'payments' ? createListState(SUPPLIER_PAYMENTS_LIST) : undefined;
	const urlFilters: UrlFilters<UrlFiltersBase> =
		listState?.filters ??
		createUrlFilters<Record<string, string | undefined>>(
			Object.fromEntries(
				filterUrlKeys(section).map((k) => [k.key, { type: 'string' as const, label: k.label }])
			),
			{
				accept: {
					...filterAccept(untrack(() => filterFields(section, []))),
					...Object.fromEntries(supplierKeys.map((k) => [k, isUuid]))
				}
			}
		);
	// the supplier choices are read once the filter bar is opened
	let filtersOpen = $state(false);
	const suppliers = supplierOptionsQuery(() => filtersOpen && supplierKeys.length > 0);
	const fields = $derived(
		listState
			? supplierPaymentFields(suppliers.data?.items ?? [])
			: filterFields(section, suppliers.data?.items ?? [])
	);
	// the text searched for (a document number or the start of a supplier's name) is the page's, never the URL's: Go
	// searches the lists that have a `q`, from two characters
	const search = listState?.search ?? createListSearch();
	// svelte-ignore state_referenced_locally
	const searchable = SECTION_SEARCH[section];
	const listParams = $derived(
		listState
			? { ...paymentListParams(listState.filters.filters, search.value, listState.sort.value) }
			: {
					...filtersToQuery(section, urlFilters.filters as Record<string, string | undefined>),
					...searchToQuery(section, search.value)
				}
	);
	// svelte-ignore state_referenced_locally
	const rows = sectionRows[section](() => listParams);
	// shortages can be ticked and ordered together; the command ids outlive the dialog, so a reopened retry reuses them
	const picked = createBulkSelection<PurchaseRowVm>(
		() => section,
		() => rows.items
	);
	// Go lists 100 of each kind of reorder suggestion and says when there were more
	const partlyListed = $derived((rows.meta as { truncated?: boolean } | undefined)?.truncated);
	const canPick = $derived(section === 'reorder' && session.canAny(P.purchaseOrdersManage));
	let reorderPlan = $state.raw<ReorderPlan>();
	const bulkActions = [
		{
			id: 'order',
			label: 'Make orders',
			shortLabel: 'Order',
			icon: ShoppingBag,
			onClick: () => {
				const ticked = picked.getSelectedItems(rows.items);
				reorderPlan = planReorder(ticked.flatMap((r) => (r.reorder ? [r.reorder] : [])));
			}
		}
	];
	// ordered rows are unticked; skipped and failed ones stay ticked
	function untick(ids: string[]) {
		for (const itemId of ids) if (picked.isSelected(itemId)) picked.toggle(itemId);
	}
	// the order Go applied is read back, so the menu shows it when the address did not say
	listState?.readBack(() => rows as { isFetching: boolean; meta?: Partial<PaymentsMeta> });
	function clearFilters() {
		urlFilters.clearAll();
		search.value = '';
	}

	// the rows of the old books (Go keys a payables row by its document): each opens its own record
	const openings = $derived(new Set(rows.items.filter((r) => r.opening).map((r) => r.id)));

	const PATHS: Record<PurchaseSection, (recordId?: string) => string> = {
		orders: (r) => resolve('/(app)/purchase/orders/[[id=uuid]]', { id: r }),
		receipts: (r) => resolve('/(app)/purchase/receipts/[[id=uuid]]', { id: r }),
		bills: (r) => resolve('/(app)/purchase/bills/[[id=uuid]]', { id: r }),
		// a row of the old books opens its own record (`/purchase/payables/opening/{id}`, lane OA)
		payables: (r) =>
			r && (openings.has(r) || (opening && r === id))
				? resolve('/(app)/purchase/payables/opening/[id=uuid]', { id: r })
				: resolve('/(app)/purchase/payables/[[id=uuid]]', { id: r }),
		payments: (r) => resolve('/(app)/purchase/payments/[[id=uuid]]', { id: r }),
		returns: (r) => resolve('/(app)/purchase/returns/[[id=uuid]]', { id: r }),
		suppliers: (r) => resolve('/(app)/purchase/suppliers/[[id=uuid]]', { id: r }),
		materials: (r) => resolve('/(app)/purchase/materials/[[id=uuid]]', { id: r }),
		reorder: (r) => resolve('/(app)/purchase/reorder/[[id=uuid]]', { id: r }),
		'job-work': (r) => resolve('/(app)/purchase/job-work/[[id=uuid]]', { id: r })
	};

	// the list's own filters travel with every path of this section's list and records (the open record's id does not)
	function filterQuery(): string {
		const q = new SvelteURLSearchParams();
		for (const [key, value] of Object.entries(urlFilters.filters))
			for (const v of [value ?? []].flat()) if (v) q.append(key, v);
		const text = q.toString();
		return text ? `?${text}` : '';
	}
	const recordPath = (recordId?: string) => `${PATHS[section](recordId)}${filterQuery()}`;

	// the open record is the route's id; opening and closing it are history entries (Back closes it)
	const selection = createPaneSelection('purchase-record', {
		id: () => id,
		path: (recordId) => recordPath(recordId)
	});

	// a New menu entry (New purchase order, New supplier, Enter bill, Book goods in) lands here with ?new=1
	let creating = $state(false);
	// the section create button's own rule (mayCreate)
	createNewParam(
		() => (creating = true),
		() => mayCreate
	);

	function setCreating(open: boolean) {
		creating = open;
	}

	function created(recordId: string) {
		// not-a-guard: opens the record that was just made
		void goto(PATHS[view.create?.opens ?? section](recordId) as ResolvedPathname);
	}
</script>

{#snippet savedViews()}
	{#if listState}
		<SavedViewsMenu list={listState} />
	{/if}
{/snippet}

<svelte:head><title>{meta.label} · Purchase · LeadKart</title></svelte:head>
<PageHeader title="Purchase" />

{#snippet newRecord()}
	<!-- the suppliers list offers their import (Go's purchase.suppliers.import, the import page's own rule) -->
	{#if section === 'suppliers'}
		<ImportAction
			route={NAV_ROUTES.purchaseImport}
			caps={session.capabilities}
			inTenantContext={session.inTenantContext}
			href={resolve('/(app)/purchase/import/suppliers')}
		/>
	{/if}
	{#if mayCreate && view.create}
		<Button size="sm" onclick={() => setCreating(true)}>
			<Icon icon={Plus} size="xs" />
			{view.create.label}
		</Button>
	{/if}
{/snippet}

{#snippet exportList()}
	{#if fileExport}
		<ExportAction
			access={fileExport.access}
			caps={session.capabilities}
			inTenantContext={session.inTenantContext}
			files={sheetFiles(fileExport.op, (format) => fileExport.run(listParams, format))}
		/>
	{/if}
{/snippet}

{#snippet recordRow(r: PurchaseRowVm)}
	<ListRow href={recordPath(r.id)} onclick={selection.linkClick(r.id)} current={r.id === id}>
		{#snippet title()}<span class={r.struck && 'line-through'}>{r.title}</span>{/snippet}
		{#snippet sub()}{r.sub}{/snippet}
		{#snippet meta()}{r.meta}{/snippet}
		{#snippet amount()}
			<span class="flex flex-col items-end gap-0.5">
				{#if r.amount}<span class={['tabular-nums', r.struck && 'line-through']}>
						{r.amount}
					</span>{/if}
				<Badge variant={r.badge.variant} size="sm">{r.badge.label}</Badge>
			</span>
		{/snippet}
		{#snippet trailing()}
			{#if r.contact}
				<ContactActions
					phone={r.contact.phone}
					name={r.contact.name}
					whatsappText={contactText.greeting(r.contact.name)}
				/>
			{/if}
		{/snippet}
	</ListRow>
{/snippet}

<div data-app-fit>
	{#if !available}
		<EmptyState
			icon={ShoppingBag}
			title="This list isn't available"
			description="Pick another list of Purchase from the section menu."
		/>
	{:else}
		<AppFrame bind:detailOpen={selection.detailOpen} detailTitle={meta.record}>
			{#snippet nav()}
				<SectionNav
					items={purchaseViews(session.capabilities, session.inTenantContext)}
					label={PURCHASE_NAV_LABEL}
				/>
			{/snippet}

			{#snippet list()}
				<ListPane
					list={rows}
					app="purchase"
					title={meta.label}
					noun={meta.noun}
					testId="purchase-list"
					rowKey={(r) => r.id}
					action={newRecord}
					selection={canPick ? picked : undefined}
					bulkActions={canPick ? bulkActions : undefined}
					empty={urlFilters.hasActive || search.value
						? { ...NO_MATCH, clear: clearFilters }
						: meta.empty}
				>
					{#snippet toolbar()}
						{#if partlyListed}
							<p class="caption text-muted-foreground" role="status">
								More items need ordering than are listed here.
							</p>
						{/if}
						{#if searchable || filterDefs.length > 0 || fileExport}
							<ListToolbar
								views={savedViews}
								search={searchable
									? {
											value: search.value,
											onSearch: (q) => (search.value = q),
											label: searchable.label,
											placeholder: searchable.label,
											maxlength: SEARCH_MAX
										}
									: undefined}
								{fields}
								{urlFilters}
								sort={listState?.sort}
								export={fileExport ? exportList : undefined}
								bind:filtersOpen
							/>
						{/if}
					{/snippet}
					{#snippet row(r)}{@render recordRow(r)}{/snippet}
				</ListPane>
			{/snippet}

			{#snippet detail()}
				{#if id}
					{#key `${section}:${id}:${opening}`}
						{#if opening && view.OpeningDetail}
							<view.OpeningDetail {id} />
						{:else}
							<view.Detail {id} />
						{/if}
					{/key}
				{:else if view.Overview}
					<view.Overview />
				{:else}
					<EmptyState
						icon={ShoppingBag}
						title={meta.pick.title}
						description={meta.pick.description}
					/>
				{/if}
			{/snippet}
		</AppFrame>
	{/if}
</div>

{#if reorderPlan}
	<BulkReorderDialog plan={reorderPlan} onMade={untick} onClose={() => (reorderPlan = undefined)} />
{/if}

{#if view.create}
	<!-- the sheet is fetched the first time it is opened -->
	<LazyComponent
		load={view.create.Sheet}
		when={creating}
		onerror={() => setCreating(false)}
		props={{ open: creating, onOpenChange: setCreating, onCreated: created }}
	/>
{/if}
