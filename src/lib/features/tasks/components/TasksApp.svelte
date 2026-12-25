<script lang="ts">
	/**
	 * The Tasks app: the tasks in the caller's scope (own, their team's or the company's, by permission; Go decides),
	 * soonest due first, with the open task beside the list. The route is `/tasks/{id?}`. The filters and sort are Go's
	 * and live in the URL; the assignee and team are page state (a member's id never goes in the URL). Open tasks show
	 * by default; the All chip includes finished and cancelled ones. A person who reads a team starts on Team tasks and
	 * may switch to My tasks (`?view=my`).
	 */
	import type { Component } from 'svelte';
	import { _ } from 'svelte-i18n';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import type { ResolvedPathname } from '$app/types';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import { ListPane, ListRow, ListToolbar, StatusChips } from '#lib/components/data/index.ts';
	import type { MemberFieldProps } from '#lib/components/data/FilterBar.svelte';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import { Badge, Button, EmptyState } from '#lib/components/ui/index.ts';
	import {
		createDialogState,
		createListState,
		createPaneSelection,
		listQuery
	} from '#lib/hooks/index.ts';
	import { ListTodo, Plus } from '#lib/icons/index.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import { ACTION, P, session } from '#lib/features/auth/index.ts';
	import { SavedViewsMenu } from '#lib/features/saved-views/index.ts';
	import {
		attributionName,
		memberNamesQuery,
		nameMemberFilters
	} from '#lib/features/users/index.ts';
	import { TASKS_LIST, taskListFields } from '../list-config';
	import { taskCountsQuery, tasksList } from '../queries';
	import {
		openChoicePatch,
		openOnly,
		taskCountBadges,
		taskCountsParams,
		taskListEmpty,
		taskListParams,
		taskRow
	} from '../view-models';
	import NewTaskSheet from './NewTaskSheet.svelte';
	import TaskDetail from './TaskDetail.svelte';

	let {
		id,
		memberField
	}: {
		id?: string;
		/** the assignee and team picker (the users feature's, handed in by the route) */
		memberField: Component<MemberFieldProps>;
	} = $props();

	const listState = createListState(TASKS_LIST);
	let filtersOpen = $state(false);

	// only a person who reads beyond their own tasks has a team to switch from
	const teamOffered = $derived(session.canAny(P.tasksReadTeam, P.tasksReadAll));
	const view = $derived(page.url.searchParams.get('view'));
	const toReview = $derived(view === 'to-review');
	const mine = $derived(teamOffered && view === 'my');
	const counts = taskCountsQuery(() => taskCountsParams(teamOffered, mine));

	// Go searches a task's members only for a person who may reassign, so the people fields need that right
	const peopleOffered = $derived(!mine && !toReview && session.canAny(...ACTION.taskReassign));
	const people = $derived(peopleOffered ? listState.page : undefined);
	nameMemberFilters(() => people);
	const fields = $derived(taskListFields(peopleOffered ? memberField : undefined));

	const tasks = tasksList(() =>
		toReview
			? // Go sorts the review queue one way and it takes no filters
				{ box: 'to_review', sort: 'due:asc' }
			: taskListParams(
					listState.filters.filters,
					// my own id goes to Go only, never into the page's URL
					mine ? { assignee: [session.principal?.membershipId ?? ''] } : people?.values,
					listState.sort.value
				)
	);
	listState.readBack(() => tasks);
	const open = $derived(openOnly(listState.filters.filters));
	// narrowed by something other than the Open / All chips
	const narrowed = $derived(
		listState.filters.activeChips.some((c) => c.key !== 'open') || (people?.chips.length ?? 0) > 0
	);
	// one names call for the rows on screen
	const names = memberNamesQuery(() => tasks.items.map((t) => t.assigned_to_membership_id));
	const holder = (memberId: string) => attributionName(names.data ?? new Map(), memberId);

	const mayCreate = $derived(session.canAny(P.tasksManage));
	const creating = createDialogState();

	// the open task is the route's id; opening and closing it are history entries (Back closes it); the filters travel
	const openPath = (taskId?: string) =>
		`${resolve('/(app)/tasks/[[id=uuid]]', { id: taskId })}${listQuery()}`;
	const selection = createPaneSelection('task', { id: () => id, path: openPath });

	function showView(view: string | null) {
		const search = new SvelteURLSearchParams(page.url.searchParams.toString());
		if (view) search.set('view', view);
		else search.delete('view');
		const path = resolve('/(app)/tasks/[[id=uuid]]', { id });
		// not-a-guard: switches which tasks the list shows
		void goto(`${path}${listQuery(`?${search}`)}` as ResolvedPathname, {
			reset: false,
			replace: true,
			state: page.state
		});
	}
</script>

{#snippet savedViews()}
	<SavedViewsMenu list={listState} />
{/snippet}

<svelte:head><title>{$_('pages.tasks.title')} · LeadKart</title></svelte:head>
<PageHeader title={$_('pages.tasks.title')}>
	{#snippet meta()}
		{#each counts.data ? taskCountBadges(counts.data) : [] as c (c.key)}
			<Badge variant={c.key === 'overdue' ? 'danger' : 'secondary'} size="sm">{c.label}</Badge>
		{/each}
	{/snippet}
	{#snippet actions()}
		<Button variant="secondary" size="sm" href={resolve('/(app)/tasks/series')}>Recurring</Button>
	{/snippet}
</PageHeader>

<div data-app-fit>
	<AppFrame bind:detailOpen={selection.detailOpen} detailTitle={$_('pages.task.title')}>
		{#snippet list()}
			<ListPane
				list={tasks}
				app="tasks"
				title={$_('pages.tasks.title')}
				noun="tasks"
				testId="tasks-list"
				rowKey={(t) => t.id}
				empty={toReview
					? { title: 'Nothing to review', description: 'Work sent for your review shows here.' }
					: { ...taskListEmpty({ narrowed, open }), clear: narrowed ? listState.clear : undefined }}
				action={mayCreate ? newTask : undefined}
			>
				{#snippet toolbar()}
					<ListToolbar
						views={toReview ? undefined : savedViews}
						fields={toReview ? [] : fields}
						urlFilters={listState.filters}
						pageFilters={people}
						sort={toReview ? undefined : listState.sort}
						bind:filtersOpen
					>
						{#snippet status()}
							<StatusChips
								label="Whose tasks"
								allLabel={teamOffered ? 'Team tasks' : 'My tasks'}
								options={[
									...(teamOffered ? [{ value: 'my', label: 'My tasks' }] : []),
									{ value: 'to-review', label: 'To review' }
								]}
								value={toReview ? 'to-review' : mine ? 'my' : null}
								onChange={showView}
							/>
							{#if !toReview}
								<StatusChips
									label="Which tasks"
									options={[{ value: 'open', label: 'Open' }]}
									value={open ? 'open' : null}
									onChange={(choice) =>
										listState.filters.setMany(openChoicePatch(choice, listState.filters.filters))}
								/>
							{/if}
						{/snippet}
					</ListToolbar>
				{/snippet}
				{#snippet row(task)}
					{@const r = taskRow(task, holder(task.assigned_to_membership_id))}
					<ListRow href={openPath(r.id)} onclick={selection.linkClick(r.id)} current={r.id === id}>
						{#snippet title()}{r.title}{/snippet}
						{#snippet sub()}{r.sub}{/snippet}
						{#snippet meta()}{r.due}{/snippet}
						{#snippet amount()}<Badge variant={r.state.variant} size="sm">
								{r.state.label}
							</Badge>{/snippet}
					</ListRow>
				{/snippet}
			</ListPane>
		{/snippet}

		{#snippet detail()}
			{#if id}
				{#key id}<TaskDetail {id} />{/key}
			{:else}
				<EmptyState
					icon={ListTodo}
					title="Pick a task"
					description="What it is, who holds it and its next step open here."
				/>
			{/if}
		{/snippet}
	</AppFrame>
</div>

{#snippet newTask()}
	<Button size="sm" onclick={() => creating.show()}><Plus class="size-4" />New task</Button>
{/snippet}

{#if mayCreate}
	<NewTaskSheet bind:open={creating.open} onOpenChange={creating.onOpenChange} />
{/if}
