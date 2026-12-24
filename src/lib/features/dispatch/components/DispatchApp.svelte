<script lang="ts">
	/**
	 * The Dispatch app: an AppFrame of section nav (All notes, then each status a note walks), the newest-first list of
	 * the consignment notes in the caller's orders scope (dispatch and accounts roles see all of them) and the open note
	 * beside it. The route is `/dispatch/{view}/{id?}`; each view is Go's `?status=`. A note is made when its order is
	 * packed, so the app has no create action. The filters and sort are Go's and live in the URL; the typed search, the
	 * owners and the team are page state. Pending notes can be ticked and marked dispatched together.
	 */
	import { SavedViewsMenu } from '#lib/features/saved-views/index.ts';
	import type { Component } from 'svelte';
	import { _ } from 'svelte-i18n';
	import { resolve } from '$app/paths';
	import { toast } from 'svelte-sonner';
	import {
		ListPane,
		ListRow,
		ListToolbar,
		type FilterBarField
	} from '#lib/components/data/index.ts';
	import type { MemberFieldProps } from '#lib/components/data/FilterBar.svelte';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import { Badge, EmptyState } from '#lib/components/ui/index.ts';
	import { createListState, createPaneSelection, listQuery } from '#lib/hooks/index.ts';
	import { createBulkSelection } from '#lib/hooks/use-bulk-selection.svelte.ts';
	import { Truck } from '#lib/icons/index.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import { formatDate } from '#lib/utils/format.ts';
	import { keepSkipped, selectionLimitError } from '#lib/utils/bulk.ts';
	import { createCommandIds } from '#lib/utils/command-ids.ts';
	import { SEARCH_MAX } from '#lib/utils/search-text.ts';
	import { ACTION, session } from '#lib/features/auth/index.ts';
	import { nameMemberFilters } from '#lib/features/users/index.ts';
	import { dispatchBulkActions, DISPATCH_BULK_LIMIT } from '../bulk-actions';
	import { DISPATCH_FILTER_FIELDS, DISPATCH_LIST } from '../list-config';
	import { bulkDispatchMutation, consignmentNotesList } from '../queries';
	import type { ConsignmentNote } from '../schemas';
	import {
		DISPATCH_EMPTY,
		noteNoMatch,
		DISPATCH_VIEWS,
		dispatchListParams,
		noteRow,
		noteSearchHint,
		type DispatchView
	} from '../view-models';
	import BulkDispatchSheet from './BulkDispatchSheet.svelte';
	import ConsignmentNoteDetail from './ConsignmentNoteDetail.svelte';

	let {
		view,
		id,
		memberField
	}: {
		view: DispatchView;
		id?: string;
		/** the owner and team pickers (the users feature's, handed in by the route) */
		memberField: Component<MemberFieldProps>;
	} = $props();

	const listState = createListState(DISPATCH_LIST, () => view);
	let filtersOpen = $state(false);

	// an owner is picked among the members Go lets this person assign to, so the fields need that right
	const ownerOffered = $derived(session.canAny(...ACTION.leadAssign));
	const owners = $derived(ownerOffered ? listState.page : undefined);
	nameMemberFilters(() => owners);
	const fields = $derived<FilterBarField[]>(
		ownerOffered
			? [
					...DISPATCH_FILTER_FIELDS,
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
			: DISPATCH_FILTER_FIELDS
	);

	const notes = consignmentNotesList(() =>
		dispatchListParams(
			view,
			listState.filters.filters,
			owners?.values,
			listState.search.value,
			listState.sort.value
		)
	);
	listState.readBack(() => notes);
	const filtered = $derived(
		listState.filters.hasActive || (owners?.chips.length ?? 0) > 0 || listState.search.value !== ''
	);

	// the ticked notes (cleared when the view, filters or search change); the command ids live with the list
	const picked = createBulkSelection<{ id: string }>(
		() => `${view}|${listState.scopeKey}`,
		() => notes.items
	);
	const commandIds = createCommandIds();
	const bulk = bulkDispatchMutation();
	// the notes the sheet asks a docket for, taken as it opens so a refetch cannot change the form under the reader
	let sheetNotes = $state.raw<ConsignmentNote[]>([]);
	let sheetDockets = $state.raw<Record<string, string>>({});
	let dispatching = $state(false);
	const openBulk = () => {
		const refused = selectionLimitError(picked.count, DISPATCH_BULK_LIMIT);
		if (refused) return void toast.error(refused);
		sheetNotes = notes.items.filter((n) => picked.selected.has(n.id));
		sheetDockets = {};
		dispatching = true;
	};
	const submitBulk = async (dockets: Record<string, string>) => {
		const result = await bulk.mutateAsync({ dockets, commandIds });
		keepSkipped(picked, result.skipped, (s) => s.consignment_note_id);
		// the sheet goes on with what was skipped, so its typed dockets are not lost
		const left = sheetNotes.filter((n) => picked.selected.has(n.id));
		if (left.length === 0) return void (dispatching = false);
		sheetNotes = left;
		sheetDockets = dockets;
	};
	const bulkActions = $derived(
		dispatchBulkActions({ manage: session.canAny(...ACTION.dispatchManage), view }, openBulk)
	);

	const pathOf = (v: DispatchView, noteId?: string) =>
		resolve('/(app)/dispatch/[view=dispatchview]/[[id=uuid]]', { view: v, id: noteId });
	const views = DISPATCH_VIEWS.map((v) => ({ href: pathOf(v.id), label: v.label }));
	const title = $derived(DISPATCH_VIEWS.find((v) => v.id === view)?.label ?? 'All notes');
	// the open note is the route's id; opening and closing it are history entries (Back closes it); the filters travel
	const openPath = (noteId?: string) => `${pathOf(view, noteId)}${listQuery()}`;
	const selection = createPaneSelection('consignment-note', { id: () => id, path: openPath });
</script>

{#snippet savedViews()}
	<SavedViewsMenu list={listState} />
{/snippet}

<svelte:head><title>{$_('pages.dispatch.title')} · LeadKart</title></svelte:head>
<PageHeader title={$_('pages.dispatch.title')} />

<div data-app-fit>
	<AppFrame bind:detailOpen={selection.detailOpen} detailTitle={$_('pages.consignmentNote.title')}>
		{#snippet nav()}<SectionNav items={views} label="Dispatch views" />{/snippet}

		{#snippet list()}
			<ListPane
				list={notes}
				app="dispatch"
				{title}
				noun="consignment notes"
				testId="consignment-notes-list"
				rowKey={(n) => n.id}
				empty={filtered
					? { ...noteNoMatch(listState.search.value), clear: listState.clear }
					: DISPATCH_EMPTY[view]}
				selection={bulkActions.length > 0 ? picked : undefined}
				{bulkActions}
			>
				{#snippet toolbar()}
					<ListToolbar
						views={savedViews}
						search={{
							value: listState.search.value,
							onSearch: (q) => (listState.search.value = q),
							label: 'Search by docket or customer',
							placeholder: 'Search by docket or customer',
							maxlength: SEARCH_MAX,
							hint: noteSearchHint(listState.search.value)
						}}
						{fields}
						urlFilters={listState.filters}
						pageFilters={owners}
						sort={listState.sort}
						bind:filtersOpen
					/>
				{/snippet}
				{#snippet row(note)}
					{@const r = noteRow(note)}
					<ListRow href={openPath(r.id)} onclick={selection.linkClick(r.id)} current={r.id === id}>
						{#snippet title()}{r.title}{/snippet}
						{#snippet sub()}{r.sub}{/snippet}
						{#snippet meta()}{formatDate(r.createdAt)}{/snippet}
						{#snippet amount()}<span class="flex gap-1">
								{#if r.flag}<Badge variant="warning" size="sm">{r.flag}</Badge>{/if}
								<Badge variant={r.statusVariant} size="sm">{r.statusLabel}</Badge>
							</span>{/snippet}
					</ListRow>
				{/snippet}
			</ListPane>
		{/snippet}

		{#snippet detail()}
			{#if id}
				{#key id}<ConsignmentNoteDetail {id} />{/key}
			{:else}
				<EmptyState
					icon={Truck}
					title="Pick a consignment note"
					description="Its shipment, progress and next step open here."
				/>
			{/if}
		{/snippet}
	</AppFrame>
</div>

<BulkDispatchSheet
	dockets={sheetDockets}
	bind:open={dispatching}
	onOpenChange={(o) => (dispatching = o)}
	notes={sheetNotes}
	onSubmit={submitBulk}
/>
