<script lang="ts">
	/**
	 * The queue (contacts still to be decided, oldest first) and Contacts (every one), each searched by name or number,
	 * with the contact beside the list. A contact is a business record, so its id may be in the path.
	 */
	import { SavedViewsMenu } from '#lib/features/saved-views/index.ts';
	import { resolve } from '$app/paths';
	import { ListPane, ListRow, ListToolbar } from '#lib/components/data/index.ts';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import { Badge, EmptyState } from '#lib/components/ui/index.ts';
	import { session } from '#lib/features/auth/index.ts';
	import {
		createListState,
		createPaneSelection,
		listQuery,
		type ListState,
		type PageFiltersBase
	} from '#lib/hooks/index.ts';
	import { Phone } from '#lib/icons/index.ts';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import { phoneLabel } from '#lib/utils/indian-formats.ts';
	import { SEARCH_MAX } from '#lib/utils/search-text.ts';
	import { QUEUE_FILTER_FIELDS, type ContactUrlFilters } from '../filter-fields';
	import { SUPPLY_CONTACTS_LIST } from '../list-config';
	import { contactsList } from '../queries';
	import { contactListParams, toContactRow } from '../view-models';
	import { SUPPLY_NAV_LABEL, supplySectionViews, type SupplyView } from '../views';
	import AddContactSheet from './AddContactSheet.svelte';
	import ContactDetail from './ContactDetail.svelte';
	import SupplyActions from './SupplyActions.svelte';

	let {
		view,
		id,
		listState: given
	}: {
		view: SupplyView;
		id?: string;
		listState?: ListState<ContactUrlFilters, PageFiltersBase>;
	} = $props();

	// the parent keys this component on the view, so the view is fixed for its life
	const queue = $derived(view === 'queue');
	const listState =
		// svelte-ignore state_referenced_locally
		given ?? createListState(SUPPLY_CONTACTS_LIST, () => view);
	const filters = $derived(listState.filters);
	const search = $derived(listState.search);
	const views = $derived(supplySectionViews(session.canAny));

	const contacts = contactsList(() =>
		contactListParams(view, filters.filters, search.value, listState.sort.value)
	);

	let filtersOpen = $state(false);
	let adding = $state(false);
	const listPath = $derived(resolve('/(app)/supply/[view=supplyview]/[[id=uuid]]', { view }));
	const openPath = (contactId: string) =>
		`${resolve('/(app)/supply/[view=supplyview]/[[id=uuid]]', { view, id: contactId })}${listQuery()}`;
	const selection = createPaneSelection('contact', {
		id: () => id,
		path: (contactId) => (contactId ? openPath(contactId) : `${listPath}${listQuery()}`)
	});

	function clearFilters() {
		filters.clearAll();
		search.value = '';
	}
</script>

{#snippet savedViews()}
	<SavedViewsMenu list={listState} />
{/snippet}

<AppFrame bind:detailOpen={selection.detailOpen} detailTitle="Contact">
	{#snippet nav()}<SectionNav items={views} label={SUPPLY_NAV_LABEL} />{/snippet}

	{#snippet list()}
		<ListPane
			list={contacts}
			app="supply"
			title={queue ? 'To verify' : 'All contacts'}
			noun="contacts"
			testId="contacts-list"
			rowKey={(c) => c.id}
			empty={filters.hasActive || search.value !== ''
				? {
						title: 'No contact matches',
						description: 'Try a different filter or search.',
						clear: clearFilters
					}
				: queue
					? {
							title: 'The queue is empty',
							description: 'Contacts you add or upload wait here for their call.'
						}
					: { title: 'No contacts yet', description: 'Add a contact or upload a list.' }}
		>
			{#snippet action()}
				<!-- quiet while a contact is open: its own next step is the primary one -->
				<SupplyActions onAdd={() => (adding = true)} quiet={id !== undefined} />
			{/snippet}
			{#snippet toolbar()}
				<ListToolbar
					views={savedViews}
					search={{
						value: search.value,
						onSearch: (q) => (search.value = q),
						label: 'Search contacts by name or number',
						placeholder: 'Name or number',
						maxlength: SEARCH_MAX
					}}
					fields={queue ? QUEUE_FILTER_FIELDS : listState.config.fields}
					urlFilters={filters}
					sort={listState.sort}
					bind:filtersOpen
				/>
			{/snippet}
			{#snippet row(contact)}
				{@const r = toContactRow(contact)}
				<ListRow href={openPath(r.id)} onclick={selection.linkClick(r.id)} current={r.id === id}>
					{#snippet title()}{r.name}{/snippet}
					{#snippet sub()}{r.callback || r.place}{/snippet}
					{#snippet amount()}<span class="tabular-nums">{phoneLabel(r.mobile)}</span>{/snippet}
					{#snippet trailing()}
						{#if r.doNotContact}
							<Badge variant="danger">Do not contact</Badge>
						{:else}
							<Badge variant={r.stateTone}>{r.stateLabel}</Badge>
						{/if}
					{/snippet}
				</ListRow>
			{/snippet}
		</ListPane>
	{/snippet}

	{#snippet detail()}
		{#if id}
			{#key id}<ContactDetail {id} />{/key}
		{:else}
			<EmptyState
				icon={Phone}
				title="Pick a contact"
				description="Its details, calls and next step open here."
			/>
		{/if}
	{/snippet}
</AppFrame>

<AddContactSheet bind:open={adding} onAdded={(added) => selection.open(added, { ask: false })} />
