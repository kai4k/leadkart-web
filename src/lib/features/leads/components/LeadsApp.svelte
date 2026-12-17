<script lang="ts">
	/**
	 * The Leads app: an AppFrame of section nav (the views a person may read), the list of the open view and the
	 * lead beside it. The route is `/leads/{view}/{id?}`: the view is a path segment so the section nav can mark it,
	 * and the open lead keeps its view when it opens. The list is keyset paged; its filters live in the URL, except the
	 * owner and the name search: a member's id and a contact's name never go into the address bar, so both are page
	 * state (the owner with a named chip).
	 */
	import type { Component, Snippet } from 'svelte';
	import { resolve } from '$app/paths';
	import { ListPane, ListRow, ListToolbar } from '#lib/components/data/index.ts';
	import { Combobox } from '#lib/components/form/index.ts';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import { Badge, Button, EmptyState } from '#lib/components/ui/index.ts';
	import { Icon, Plus, Users } from '#lib/icons/index.ts';
	import {
		createListSearch,
		createPaneSelection,
		createUrlFilters,
		listQuery
	} from '#lib/hooks/index.ts';
	import { SEARCH_MAX } from '#lib/utils/search-text.ts';
	import { ACTION, session } from '#lib/features/auth/index.ts';
	import {
		attributionName,
		createMemberPicker,
		memberNamesQuery
	} from '#lib/features/users/index.ts';

	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import {
		LEAD_FILTER_FIELDS,
		LEAD_URL_ACCEPT,
		LEAD_URL_FILTERS,
		type LeadUrlFilters
	} from '../filter-fields';
	import type { HandoverSelection } from '#lib/components/data/handover-config.ts';
	import { leadBookHandover } from '../handover/config';
	import type { HandoverLead } from '../handover/schemas';
	import { leadViewsFor } from '../views';
	import { leadsList } from '../queries';
	import {
		bookHolders,
		bookIdOf,
		leadListParams,
		leadRow,
		offersOwnerFilter,
		type LeadView
	} from '../view-models';
	import LeadDetail from './LeadDetail.svelte';
	// the add-lead sheet, fetched when it is first opened (LazyComponent): not on the leads page's first load
	const loadLeadFormSheet = () => import('./LeadFormSheet.svelte');

	let {
		view,
		id,
		credit
	}: {
		view: LeadView;
		id?: string;
		/** What the page adds to an open lead's detail: the customer's credit account (the Payments app owns it). */
		credit?: Snippet<[string]>;
	} = $props();

	const filters = createUrlFilters<LeadUrlFilters>(LEAD_URL_FILTERS, { accept: LEAD_URL_ACCEPT });

	const me = $derived(session.principal?.membershipId ?? '');
	const offered = $derived(leadViewsFor(session.canAny));
	const views = $derived(
		offered.map((v) => ({
			href: resolve('/(app)/leads/[view=leadview]/[[id=uuid]]', { view: v.id }),
			label: v.label
		}))
	);
	// a view this person may not read (a typed link) is not shown: the same answer as a view that does not exist
	const available = $derived(offered.some((v) => v.id === view));
	const canAdd = $derived(session.canAny(...ACTION.leadManage));

	// the owner filter: page state, never the URL (a member's id stays out of the address bar, CLAUDE.md rule 10). It
	// is a typeahead over the members Go lets this person assign to, so it is offered only with `crm.leads.assign`,
	// and only in a view that does not name its own owner; the chosen one is named from its id for its chip
	let owner = $state<string | undefined>();
	const ownerOffered = $derived(offersOwnerFilter(view, session.canAny(...ACTION.leadAssign)));
	const picker = createMemberPicker();
	const chosenOwner = memberNamesQuery(() => (owner && ownerOffered ? [owner] : []));
	const ownerChip = $derived(
		owner && ownerOffered
			? [
					{
						key: 'owner',
						label: 'Owner',
						value: attributionName(chosenOwner.data ?? new Map(), owner),
						onRemove: () => (owner = undefined)
					}
				]
			: []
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

	// the name typed in the search box: page state, never the URL (a contact's name stays out of the address bar)
	const search = createListSearch();

	const leads = leadsList(
		() =>
			leadListParams(view, filters.filters, me, {
				owner: ownerOffered ? owner : undefined,
				name: search.value
			}),
		() => available
	);
	const names = memberNamesQuery(() =>
		leads.items.map((l) => l.assignee_membership_id).filter((m): m is string => Boolean(m))
	);
	const nameOf = (membershipId: string) => attributionName(names.data ?? new Map(), membershipId);

	let filtersOpen = $state(false);
	let adding = $state(false);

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

<svelte:head><title>Leads · LeadKart</title></svelte:head>
<PageHeader title="Leads" />

{#snippet ownerFilter()}
	<Combobox
		label="Owner"
		placeholder="Type a name"
		options={picker.options}
		value={owner ?? ''}
		selectedLabel={owner ? chosenOwner.data?.get(owner)?.display_name : undefined}
		clearable
		onValueChange={(v) => (owner = v || undefined)}
		onInput={(q) => picker.setQuery(q)}
		loading={picker.loading}
		emptyState={picker.emptyState}
	/>
{/snippet}

<div data-app-fit>
	{#if !available}
		<EmptyState
			icon={Users}
			title="This view isn't available"
			description="Pick another view of Leads from the list."
		/>
	{:else}
		<AppFrame bind:detailOpen={selection.detailOpen} detailTitle="Lead">
			{#snippet nav()}<SectionNav items={views} label="Lead views" />{/snippet}

			{#snippet list()}
				<ListPane
					list={leads}
					app="leads"
					title="Leads"
					noun="leads"
					testId="leads-list"
					rowKey={(l) => l.id}
					empty={filters.hasActive ||
					ownerChip.length > 0 ||
					bookChip.length > 0 ||
					search.value !== ''
						? { title: 'No lead matches', description: 'Try a different filter.' }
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
						{#if canAdd}
							<Button size="sm" onclick={() => (adding = true)}>
								<Icon icon={Plus} size="xs" /> Add lead
							</Button>
						{/if}
					{/snippet}
					{#snippet toolbar()}
						<ListToolbar
							search={{
								value: search.value,
								onSearch: (q) => (search.value = q),
								label: 'Search leads by name',
								placeholder: 'Search by name',
								maxlength: SEARCH_MAX
							}}
							fields={LEAD_FILTER_FIELDS}
							urlFilters={filters}
							chips={[...ownerChip, ...bookChip]}
							bind:filtersOpen
							extraFilters={ownerOffered ? ownerFilter : undefined}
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
							{#snippet sub()}{r.sub}{/snippet}
							{#snippet meta()}{r.owner}{/snippet}
							{#snippet amount()}<Badge variant={r.stageVariant}>{r.stageLabel}</Badge>{/snippet}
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
