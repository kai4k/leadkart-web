<script lang="ts">
	/**
	 * The Leads app: an AppFrame of section nav (the views a person may read), the list of the open view and the
	 * lead beside it. The route is `/leads/{view}/{id?}`: the view is a path segment so the section nav can mark it,
	 * and the open lead keeps its view when it opens. The list is keyset paged; its filters and sort live in the URL, except
	 * the owners, the team and the typed search: a member's id, a contact's name and a phone never go into the address
	 * bar, so they are page state (the members with named chips). The page owns the list's state (`createListState`, its
	 * snapshot brings Back's search and members back).
	 */
	import { takeHomeMembers } from '../home-members.svelte';
	import ExportAction from '#lib/components/data/ExportAction.svelte';
	import { sheetFiles } from '#lib/hooks/use-export.svelte.ts';
	import { SavedViewsMenu } from '#lib/features/saved-views/index.ts';
	import { createNewParam } from '#lib/hooks/use-new-param.svelte.ts';
	import type { Component, Snippet } from 'svelte';
	import { resolve } from '$app/paths';
	import {
		ContactActions,
		ListPane,
		ListRow,
		ListToolbar,
		type FilterBarField
	} from '#lib/components/data/index.ts';
	import type { MemberFieldProps } from '#lib/components/data/FilterBar.svelte';
	import ImportAction from '#lib/components/data/ImportAction.svelte';
	import { EXPORT_ACCESS, NAV_ROUTES } from '#lib/config/nav.ts';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import { Badge, Button, EmptyState, toast } from '#lib/components/ui/index.ts';
	import { Icon, Plus, Users } from '#lib/icons/index.ts';
	import {
		createContactText,
		createPaneSelection,
		listQuery,
		type ListState
	} from '#lib/hooks/index.ts';
	import { createCommandIds } from '#lib/utils/command-ids.ts';
	import { createBulkSelection } from '#lib/hooks/use-bulk-selection.svelte.ts';
	import { SEARCH_MAX } from '#lib/utils/search-text.ts';
	import { leadSearchParams, searchHint } from '../search';
	import { ACTION, session } from '#lib/features/auth/index.ts';
	import {
		attributionName,
		memberNamesQuery,
		nameMemberFilters
	} from '#lib/features/users/index.ts';

	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import {
		LEAD_FILTER_FIELDS,
		type LeadMemberFilters,
		type LeadUrlFilters
	} from '../filter-fields';
	import type { HandoverSelection } from '#lib/components/data/handover-config.ts';
	import { leadBookHandover, leadHandover } from '../handover/config';
	import { leadBulkActions, keepSkipped, type LeadBulkKind } from '../bulk-actions';
	import type { HandoverLead } from '../handover/schemas';
	import type { BulkChangeResult } from '../schemas';
	import { LEADS_NAV_LABEL, leadSectionViews, leadViewsFor } from '../views';
	import { exportLeads, leadsList } from '../queries';
	import {
		bookHolders,
		BULK_CHANGE_LIMIT,
		BULK_REASSIGN_LIMIT,
		bookIdOf,
		bulkLimitError,
		leadListParams,
		leadRow,
		leadRowSub,
		offersOwnerFilter,
		type LeadView
	} from '../view-models';
	import LeadDetail from './LeadDetail.svelte';
	// the add-lead sheet, fetched when it is first opened (LazyComponent): not on the leads page's first load
	const loadLeadFormSheet = () => import('./LeadFormSheet.svelte');

	let {
		view,
		id,
		credit,
		listState,
		memberField
	}: {
		view: LeadView;
		id?: string;
		/** What the page adds to an open lead's detail: the customer's credit account (the Payments app owns it). */
		credit?: Snippet<[string]>;
		/** the list's state the page owns (its snapshot brings the search and the members back on Back) */
		listState: ListState<LeadUrlFilters, LeadMemberFilters>;
		/** the member field the owner and team filters are picked with (`MemberFilterField`, handed in by the page) */
		memberField: Component<MemberFieldProps>;
	} = $props();

	const filters = $derived(listState.filters);
	const pageFilters = $derived(listState.page);
	const search = $derived(listState.search);

	const contactText = createContactText();
	const me = $derived(session.principal?.membershipId ?? '');
	const offered = $derived(leadViewsFor(session.canAny));
	const views = $derived(
		leadSectionViews(session.canAny, session.capabilities, session.inTenantContext)
	);
	// a view this person may not read (a typed link) is not shown: the same answer as a view that does not exist
	const available = $derived(offered.some((v) => v.id === view));
	const canAdd = $derived(session.canAny(...ACTION.leadManage));

	// the owner filter: page state, never the URL (a member's id stays out of the address bar, CLAUDE.md rule 10). It
	// is a typeahead over the members Go lets this person assign to (the bar's member field), so it is offered only
	// with `crm.leads.assign`, and only in a view that does not name its own owner; its chip is named from its id
	const ownerOffered = $derived(offersOwnerFilter(view, session.canAny(...ACTION.leadAssign)));
	const owners = $derived(ownerOffered ? (pageFilters?.values ?? {}) : {});
	nameMemberFilters(() => (ownerOffered ? pageFilters : undefined));
	takeHomeMembers((ids) => {
		if (!ownerOffered || !pageFilters) return false;
		pageFilters.setMany({ owner: ids, team: undefined });
		return true;
	});
	const fields = $derived<FilterBarField[]>(
		ownerOffered
			? [
					...LEAD_FILTER_FIELDS,
					{
						key: 'owner',
						label: 'Owner',
						type: 'member',
						member: { component: memberField, multiple: true }
					},
					{
						key: 'team',
						label: 'Team',
						type: 'member',
						member: { component: memberField, multiple: false }
					}
				]
			: LEAD_FILTER_FIELDS
	);

	// "the book X left" (ADR 0077): a handover's id in the link narrows the list to the leads it moved. An opaque
	// batch id is no customer-identifying token, so it may live in the URL (the notice to the new owner links here).
	// It names who held a lead, so it does not apply to the pool; its chip is the page's own, since the id is no
	// field of the filter bar. A person who may assign leads can hand the whole book to a new owner in one action.
	const bookId = $derived(bookIdOf(view, filters.filters.handover));
	const bookChip = $derived(
		bookId
			? [
					{
						key: 'handover',
						label: 'Handover',
						value: 'The book a leaver left',
						onRemove: () => filters.clearFilter('handover')
					}
				]
			: []
	);
	const canAssignBook = $derived(Boolean(bookId) && session.canAny(...ACTION.leadAssign));
	let assigningBook = $state(false);
	// the book's handover dialog, fetched when first opened: typed by what it is handed here, so the generic dialog
	// takes the leads' result and rows (a dynamic import does not carry a component's type parameters)
	const loadBookHandover = (): Promise<{
		default: Component<{
			open: boolean;
			onOpenChange: (open: boolean) => void;
			config: typeof leadBookHandover;
			selection: HandoverSelection;
			rows: ReadonlyArray<HandoverLead>;
		}>;
	}> => import('#lib/components/data/HandoverDialog.svelte');

	// the list and its export read the same params
	const leadParams = $derived(
		leadListParams(
			view,
			filters.filters,
			me,
			{ owner: owners.owner, team: owners.team, ...leadSearchParams(search.value) },
			listState.sort.value
		)
	);
	const leads = leadsList(
		() => leadParams,
		() => available
	);
	// the ticked leads (cleared when the filters or the search change) and the bulk change being asked for
	const picked = createBulkSelection<{ id: string }>(
		() => listState.scopeKey,
		() => leads.items
	);
	let bulk = $state<LeadBulkKind>();
	// the ids of the bulk commands live with the list, so a dialog closed and opened again with the same request sends the same command
	const commandIds = createCommandIds();
	const pickedIds = $derived([...picked.selected]);
	const openBulk = (kind: LeadBulkKind) => {
		const refused = bulkLimitError(
			picked.count,
			kind === 'reassign' || kind === 'distribute' ? BULK_REASSIGN_LIMIT : BULK_CHANGE_LIMIT
		);
		if (refused) toast.error(refused);
		else bulk = kind;
	};
	const bulkActions = $derived(
		leadBulkActions(
			{
				manage: session.canAny(...ACTION.leadManage),
				assign: session.canAny(...ACTION.leadAssign),
				distribute: view === 'unassigned'
			},
			openBulk
		)
	);
	const closeBulk = (o: boolean) => {
		if (!o) bulk = undefined;
	};
	const bulkDone = (result: BulkChangeResult) => keepSkipped(picked, result.skipped);
	const loadBulkStage = () => import('./BulkStageDialog.svelte');
	const loadBulkTemperature = () => import('./BulkTemperatureDialog.svelte');
	const loadBulkReminder = () => import('./BulkReminderDialog.svelte');
	const loadDistribute = () => import('./DistributeDialog.svelte');
	const loadLeadHandover = (): Promise<{
		default: Component<{
			open: boolean;
			onOpenChange: (open: boolean) => void;
			config: typeof leadHandover;
			selection: HandoverSelection;
			rows: ReadonlyArray<HandoverLead>;
		}>;
	}> => import('#lib/components/data/HandoverDialog.svelte');

	const names = memberNamesQuery(() =>
		leads.items.map((l) => l.assignee_membership_id).filter((m): m is string => Boolean(m))
	);
	const nameOf = (membershipId: string) => attributionName(names.data ?? new Map(), membershipId);

	let filtersOpen = $state(false);
	// "New lead" from the New menu (or n) lands here with ?new=1
	let adding = $state(false);
	createNewParam(
		() => (adding = true),
		() => canAdd
	);

	// the path of this view, and of a lead in it; the filters travel with both, the open lead's tab does not
	const listPath = $derived(resolve('/(app)/leads/[view=leadview]/[[id=uuid]]', { view }));
	const openPath = (leadId: string) =>
		`${resolve('/(app)/leads/[view=leadview]/[[id=uuid]]', { view, id: leadId })}${listQuery()}`;
	// the open lead is the route's id; opening and closing it are history entries (Back closes it)
	const selection = createPaneSelection('lead', {
		id: () => id,
		path: (leadId) => (leadId ? openPath(leadId) : `${listPath}${listQuery()}`)
	});
</script>

{#snippet exportLeadList()}
	<ExportAction
		access={EXPORT_ACCESS.leads}
		caps={session.capabilities}
		inTenantContext={session.inTenantContext}
		files={sheetFiles((format) => exportLeads(leadParams, format))}
	/>
{/snippet}

{#snippet savedViews()}
	<SavedViewsMenu list={listState} />
{/snippet}

<svelte:head><title>Leads · LeadKart</title></svelte:head>
<PageHeader title={offered.find((v) => v.id === view)?.label ?? 'Leads'} />

<div data-app-fit>
	{#if !available}
		<EmptyState
			icon={Users}
			title="This view isn't available"
			description="Pick another view of Leads from the list."
		/>
	{:else}
		<AppFrame bind:detailOpen={selection.detailOpen} detailTitle="Lead">
			{#snippet nav()}<SectionNav items={views} label={LEADS_NAV_LABEL} />{/snippet}

			{#snippet list()}
				<ListPane
					list={leads}
					app="leads"
					title="Leads"
					noun="leads"
					testId="leads-list"
					rowKey={(l) => l.id}
					selection={bulkActions.length > 0 ? picked : undefined}
					{bulkActions}
					empty={filters.hasActive ||
					(ownerOffered && pageFilters?.hasActive) ||
					bookChip.length > 0 ||
					search.value !== ''
						? {
								title: 'No lead matches',
								description: 'Try a different filter.',
								clear: listState.clear
							}
						: view === 'handover'
							? {
									title: 'Nothing to hand over',
									description: 'No lead is held by someone who left.'
								}
							: { title: 'No leads yet', description: 'Leads you buy or add show up here.' }}
				>
					{#snippet action()}
						{#if canAssignBook}
							<Button size="sm" variant="secondary" onclick={() => (assigningBook = true)}>
								Assign the whole book
							</Button>
						{/if}
						<!-- the company's leads from a workbook (crm.leads.import, the page's own rule) -->
						<ImportAction
							route={NAV_ROUTES.leadsImport}
							caps={session.capabilities}
							inTenantContext={session.inTenantContext}
							href={resolve('/(app)/leads/import')}
							label="Import leads"
						/>
						{#if canAdd}
							<Button size="sm" onclick={() => (adding = true)}>
								<Icon icon={Plus} size="xs" /> Add lead
							</Button>
						{/if}
					{/snippet}
					{#snippet toolbar()}
						<ListToolbar
							views={savedViews}
							search={{
								value: search.value,
								onSearch: (q) => (search.value = q),
								label: 'Search leads by name or phone',
								placeholder: 'Search by name or phone',
								maxlength: SEARCH_MAX,
								hint: searchHint(search.value)
							}}
							{fields}
							urlFilters={filters}
							pageFilters={ownerOffered ? pageFilters : undefined}
							sort={listState.sort}
							export={exportLeadList}
							chips={bookChip}
							bind:filtersOpen
						/>
					{/snippet}
					{#snippet row(lead)}
						{@const r = leadRow(lead, nameOf)}
						<ListRow
							href={openPath(r.id)}
							onclick={selection.linkClick(r.id)}
							current={r.id === id}
						>
							{#snippet title()}{r.title}{/snippet}
							<!-- one line under the name, so the name keeps its room beside the badge and the two taps -->
							{#snippet sub()}{leadRowSub(r)}{/snippet}
							{#snippet amount()}<Badge variant={r.stageVariant}>{r.stageLabel}</Badge>{/snippet}
							{#snippet trailing()}
								<ContactActions
									phone={lead.phone_e164}
									name={r.title}
									whatsappText={contactText.greeting(r.title)}
								/>
							{/snippet}
						</ListRow>
					{/snippet}
				</ListPane>
			{/snippet}

			{#snippet detail()}
				{#if id}
					{#key id}<LeadDetail {id} {credit} />{/key}
				{:else}
					<EmptyState
						icon={Users}
						title="Pick a lead"
						description="Its calls, reminders and history open here."
					/>
				{/if}
			{/snippet}
		</AppFrame>
	{/if}
</div>

<!-- the book's handover dialog is fetched once the page is idle on a book (so the first open does not wait): its code
     stays out of the list's first load -->
{#if bookId}
	<LazyComponent
		load={loadBookHandover}
		when={assigningBook}
		preload
		onerror={() => (assigningBook = false)}
		props={{
			open: assigningBook,
			onOpenChange: (o: boolean) => (assigningBook = o),
			config: leadBookHandover,
			selection: { kind: 'batch', batchId: bookId, holders: bookHolders(leads.items) },
			rows: leads.items
		}}
	/>
{/if}

<!-- the bulk dialogs are fetched when first asked for -->
<LazyComponent
	load={loadBulkStage}
	when={bulk === 'stage'}
	onerror={() => (bulk = undefined)}
	props={{
		ids: pickedIds,
		commandIds,
		open: bulk === 'stage',
		onOpenChange: closeBulk,
		onDone: bulkDone
	}}
/>
<LazyComponent
	load={loadBulkTemperature}
	when={bulk === 'temperature'}
	onerror={() => (bulk = undefined)}
	props={{
		ids: pickedIds,
		commandIds,
		open: bulk === 'temperature',
		onOpenChange: closeBulk,
		onDone: bulkDone
	}}
/>
<LazyComponent
	load={loadBulkReminder}
	when={bulk === 'follow-up'}
	onerror={() => (bulk = undefined)}
	props={{
		ids: pickedIds,
		commandIds,
		open: bulk === 'follow-up',
		onOpenChange: closeBulk,
		onDone: bulkDone
	}}
/>
<LazyComponent
	load={loadDistribute}
	when={bulk === 'distribute'}
	onerror={() => (bulk = undefined)}
	props={{
		open: bulk === 'distribute',
		onOpenChange: closeBulk,
		ids: pickedIds,
		rows: leads.items,
		onDone: (left: string[]) => {
			picked.clear();
			for (const id of left) picked.toggle(id);
		}
	}}
/>
<LazyComponent
	load={loadLeadHandover}
	when={bulk === 'reassign'}
	onerror={() => (bulk = undefined)}
	props={{
		open: bulk === 'reassign',
		onOpenChange: closeBulk,
		config: leadHandover,
		selection: {
			kind: 'ids',
			ids: pickedIds,
			name: `${pickedIds.length} selected leads`
		},
		rows: leads.items
	}}
/>

<LazyComponent
	load={loadLeadFormSheet}
	when={adding}
	onerror={() => (adding = false)}
	props={{
		open: adding,
		onOpenChange: (o: boolean) => (adding = o),
		onCreated: (newId: string) =>
			// not-a-guard: opens the lead that was just added (its sheet's form still counts as dirty: nothing to ask)
			selection.open(newId, { ask: false })
	}}
/>
