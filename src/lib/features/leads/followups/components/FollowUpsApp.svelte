<script lang="ts">
	/**
	 * The follow-ups worklist, a view of the Leads app (W3 lists 4, Task 4): the reminders due across the leads a person
	 * may see, soonest first, with the lead beside the list. Route `/leads/followups/{leadId?}`: the open record is the
	 * lead, so the pane is the lead's own record. A person who reads no team's leads sees the reminders that remind them
	 * (`responsible=me`); one who may assign can narrow to a member or a team. Filters and sort live in the URL, except
	 * the members, the team and the typed phone or name (page state, brought back with Back by the page's snapshot).
	 * Go's pages may be short or empty and still have more: the list goes on loading (`followUpsList`).
	 */
	import { SavedViewsMenu } from '#lib/features/saved-views/index.ts';
	import { untrack, type Component, type Snippet } from 'svelte';
	import { replaceState } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import type { ResolvedPathname } from '$app/types';
	import {
		ListPane,
		ListToolbar,
		type FilterBarField,
		type PageFilterChip
	} from '#lib/components/data/index.ts';
	import type { MemberFieldProps } from '#lib/components/data/FilterBar.svelte';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import { EmptyState } from '#lib/components/ui/index.ts';
	import { AlarmClock } from '#lib/icons/index.ts';
	import { createPaneSelection, listQuery, type ListState } from '#lib/hooks/index.ts';
	import { SEARCH_MAX } from '#lib/utils/search-text.ts';
	import { ACTION, P, session } from '#lib/features/auth/index.ts';
	import {
		attributionName,
		memberNamesQuery,
		nameMemberFilters
	} from '#lib/features/users/index.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import LeadDetail from '../../components/LeadDetail.svelte';
	import { exportReminders, followUpsList, reminderMutation } from '../../queries';
	import ExportAction from '#lib/components/data/ExportAction.svelte';
	import { sheetFiles } from '#lib/hooks/use-export.svelte.ts';
	import { EXPORT_ACCESS } from '#lib/config/nav.ts';
	import { takeHomeMembers } from '../../home-members.svelte';
	import { leadSearchParams, searchHint } from '../../lead-search-params';
	import { LEADS_NAV_LABEL, leadSectionViews } from '../../views';
	import { FOLLOW_UP_FILTER_FIELDS } from '../list-config';
	import {
		followUpListParams,
		followUpRow,
		responsibleMe,
		type FollowUpPageFilters,
		type FollowUpRowVm,
		type FollowUpUrlFilters
	} from '../view-models';
	import FollowUpRow from './FollowUpRow.svelte';
	// the reschedule dialog, fetched when it is first opened (LazyComponent)
	const loadRescheduleDialog = () => import('./RescheduleDialog.svelte');

	let {
		id,
		credit,
		listState,
		memberField
	}: {
		/** the open lead (the route's id) */
		id?: string;
		/** What the page adds to an open lead's detail: the customer's credit account (the Payments app owns it). */
		credit?: Snippet<[string]>;
		listState: ListState<FollowUpUrlFilters, Pick<FollowUpPageFilters, 'owner' | 'team'>>;
		/** the member field the owner and team filters are picked with (`MemberFilterField`, handed in by the page) */
		memberField: Component<MemberFieldProps>;
	} = $props();

	const filters = $derived(listState.filters);
	const pageFilters = $derived(listState.page);
	const search = $derived(listState.search);

	const views = $derived(
		leadSectionViews(session.canAny, session.capabilities, session.inTenantContext)
	);
	const canAct = $derived(session.canAny(...ACTION.leadManage));
	const ownerOffered = $derived(session.canAny(...ACTION.leadAssign));
	const owners = $derived(ownerOffered ? (pageFilters?.values ?? {}) : {});
	nameMemberFilters(() => (ownerOffered ? pageFilters : undefined));
	takeHomeMembers((ids) => {
		if (!ownerOffered || !pageFilters) return false;
		pageFilters.setMany({ owner: ids, team: undefined });
		return true;
	});
	// who reads no team's leads sees the reminders that remind them; so does one Home's "View all" of My reminders sent
	// here (page state, never the URL). It is a filter like the others: a chip says so, removing the chip lifts it, and
	// choosing an owner or a team replaces it (`responsibleMe`). Back or a refresh keeps the hand-over unless the chip was
	// removed (the history entry's state is cleared with it); a rep's default is the capability rule, so it returns.
	const handedMine = $derived(page.state.followUpsResponsible === 'me');
	let mineLifted = $state(false);
	// a new hand-over from Home starts the mode again, whatever was lifted before
	$effect(() => {
		if (handedMine) untrack(() => (mineLifted = false));
	});
	const mine = $derived(
		!mineLifted && (handedMine || !session.canAny(P.crmLeadsReadTeam, P.crmLeadsReadAll))
	);
	const mineOn = $derived(responsibleMe(owners, mine));
	function liftMine() {
		mineLifted = true;
		if (handedMine)
			replaceState(`${page.url.pathname}${page.url.search}` as ResolvedPathname, {
				...page.state,
				followUpsResponsible: undefined
			});
	}
	const mineChips = $derived<PageFilterChip[]>(
		mineOn
			? [
					{
						key: 'responsible',
						label: 'Responsible',
						value: 'me',
						onRemove: liftMine
					}
				]
			: []
	);
	const fields = $derived<FilterBarField[]>(
		ownerOffered
			? [
					...FOLLOW_UP_FILTER_FIELDS,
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
			: FOLLOW_UP_FILTER_FIELDS
	);

	// the empty state's way out: every filter the person set, the typed search too; the Responsible chip only when it was
	// a hand-over (a rep's capability default is not theirs to clear)
	function clearFilters() {
		listState.clear();
		if (handedMine) liftMine();
	}

	const followUpParams = $derived(
		followUpListParams(
			filters.filters,
			{ owner: owners.owner, team: owners.team, ...leadSearchParams(search.value) },
			listState.sort.value,
			{ mine }
		)
	);
	const followUps = followUpsList(() => followUpParams);
	const names = memberNamesQuery(() => followUps.items.map((r) => r.assigned_to_membership_id));
	const nameOf = (membershipId: string) => attributionName(names.data ?? new Map(), membershipId);

	const done = reminderMutation();
	let rescheduling = $state<FollowUpRowVm | null>(null);
	let filtersOpen = $state(false);

	const listPath = $derived(resolve('/(app)/leads/followups/[[id=uuid]]', {}));
	const openPath = (leadId: string) =>
		`${resolve('/(app)/leads/followups/[[id=uuid]]', { id: leadId })}${listQuery()}`;
	// the open lead is the route's id; opening and closing it are history entries (Back closes it)
	const selection = createPaneSelection('lead', {
		id: () => id,
		path: (leadId) => (leadId ? openPath(leadId) : `${listPath}${listQuery()}`)
	});
</script>

{#snippet savedViews()}
	<SavedViewsMenu list={listState} />
{/snippet}

{#snippet exportList()}
	<ExportAction
		access={EXPORT_ACCESS.leads}
		caps={session.capabilities}
		inTenantContext={session.inTenantContext}
		files={sheetFiles('POST /v1/crm/reminders/export', (format) =>
			exportReminders(followUpParams, format)
		)}
	/>
{/snippet}

<svelte:head><title>Follow-ups · Leads · LeadKart</title></svelte:head>
<PageHeader title="Follow-ups" />

<div data-app-fit>
	<AppFrame bind:detailOpen={selection.detailOpen} detailTitle="Lead">
		{#snippet nav()}<SectionNav items={views} label={LEADS_NAV_LABEL} />{/snippet}

		{#snippet list()}
			<ListPane
				list={followUps}
				app="leads"
				title="Follow-ups"
				noun="follow-ups"
				testId="follow-ups-list"
				rowKey={(r) => r.id}
				empty={filters.hasActive ||
				(ownerOffered && pageFilters?.hasActive) ||
				(handedMine && mineOn) ||
				search.value !== ''
					? {
							title: 'No follow-up matches',
							description: 'Try a different filter.',
							clear: clearFilters
						}
					: {
							title: 'Nothing to follow up',
							description: 'Follow-ups you set on a lead show up here when they are due.'
						}}
			>
				{#snippet toolbar()}
					<ListToolbar
						views={savedViews}
						search={{
							value: search.value,
							onSearch: (q) => (search.value = q),
							label: 'Search follow-ups by lead name or phone',
							placeholder: 'Search by name or phone',
							maxlength: SEARCH_MAX,
							hint: searchHint(search.value)
						}}
						{fields}
						urlFilters={filters}
						pageFilters={ownerOffered ? pageFilters : undefined}
						chips={mineChips}
						sort={listState.sort}
						export={exportList}
						bind:filtersOpen
					/>
				{/snippet}
				{#snippet row(reminder)}
					{@const r = followUpRow(reminder, nameOf)}
					<FollowUpRow
						row={r}
						href={openPath(r.leadId)}
						onclick={selection.linkClick(r.leadId)}
						current={r.leadId === id}
						{canAct}
						busy={done.isPending && done.variables?.id === r.id}
						onDone={() => done.mutate({ id: r.id, leadId: r.leadId })}
						onReschedule={() => (rescheduling = r)}
					/>
				{/snippet}
			</ListPane>
		{/snippet}

		{#snippet detail()}
			{#if id}
				{#key id}<LeadDetail {id} {credit} />{/key}
			{:else}
				<EmptyState
					icon={AlarmClock}
					title="Pick a follow-up"
					description="The lead, its calls and reminders open here."
				/>
			{/if}
		{/snippet}
	</AppFrame>
</div>

{#if rescheduling}
	<LazyComponent
		load={loadRescheduleDialog}
		when={rescheduling !== null}
		onerror={() => (rescheduling = null)}
		props={{
			reminder: rescheduling,
			open: rescheduling !== null,
			onOpenChange: (o: boolean) => {
				if (!o) rescheduling = null;
			}
		}}
	/>
{/if}
