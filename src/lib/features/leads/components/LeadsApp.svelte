<script lang="ts">
	/**
	 * The Leads app: an AppFrame of section nav (the views a person may read), the list of the open view and the
	 * lead beside it. The route is `/leads/{view}/{id?}`: the view is a path segment so the section nav can mark it,
	 * and the open lead keeps its view when it opens. The list is keyset paged; its filters live in the URL.
	 */
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import {
		FilterBar,
		FilterChips,
		filterAccept,
		ListPane,
		ListRow,
		SearchInput
	} from '#lib/components/data/index.ts';
	import { Combobox } from '#lib/components/form/index.ts';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import { Badge, Button, EmptyState } from '#lib/components/ui/index.ts';
	import { Filter, Icon, Plus, Users } from '#lib/icons/index.ts';
	import { createPaneSelection, createUrlFilters } from '#lib/hooks/index.ts';
	import { ACTION, P, session } from '#lib/features/auth/index.ts';
	import {
		attributionName,
		createMemberPicker,
		memberNamesQuery
	} from '#lib/features/users/index.ts';

	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import { LEAD_FILTER_FIELDS, type LeadUrlFilters } from '../filter-fields';
	import { leadsList } from '../queries';
	import { leadListParams, leadRow, leadViews, type LeadView } from '../view-models';
	import LeadDetail from './LeadDetail.svelte';
	import LeadFormSheet from './LeadFormSheet.svelte';

	let { view, id }: { view: LeadView; id?: string } = $props();

	const filters = createUrlFilters<LeadUrlFilters>(
		{
			q: { type: 'string', label: 'Name' },
			stage: { type: 'string', label: 'Stage' },
			temperature: { type: 'string', label: 'Temperature' },
			assignee: { type: 'string', label: 'Owner' },
			source: { type: 'string', label: 'Source' }
		},
		{ accept: filterAccept(LEAD_FILTER_FIELDS) }
	);

	const me = $derived(session.principal?.membershipId ?? '');
	const offered = $derived(
		leadViews({
			readUnassigned: session.canAny(P.crmLeadsReadUnassigned),
			readTeamOrAll: session.canAny(P.crmLeadsReadTeam, P.crmLeadsReadAll)
		})
	);
	const views = $derived(
		offered.map((v) => ({
			href: resolve('/(app)/leads/[view=leadview]/[[id=uuid]]', { view: v.id }),
			label: v.label
		}))
	);
	// a view this person may not read (a typed link) is not shown: the same answer as a view that does not exist
	const available = $derived(offered.some((v) => v.id === view));
	const canAdd = $derived(session.canAny(...ACTION.leadManage));

	const leads = leadsList(() => leadListParams(view, filters.filters, me));
	const names = memberNamesQuery(() =>
		leads.items.map((l) => l.assignee_membership_id).filter((m): m is string => Boolean(m))
	);
	const nameOf = (membershipId: string) => attributionName(names.data ?? new Map(), membershipId);

	// the owner filter: a typeahead over the members Go lets this person see; the chosen one is named from its id
	const picker = createMemberPicker();
	const chosenOwner = memberNamesQuery(() =>
		filters.filters.assignee ? [filters.filters.assignee] : []
	);
	let filtersOpen = $state(false);
	let adding = $state(false);

	// the path of this view, and of a lead in it; the filters travel with both
	const listPath = $derived(resolve('/(app)/leads/[view=leadview]/[[id=uuid]]', { view }));
	const openPath = (leadId: string) =>
		`${resolve('/(app)/leads/[view=leadview]/[[id=uuid]]', { view, id: leadId })}${page.url.search}`;
	// the open lead is the route's id; opening and closing it are history entries (Back closes it)
	const selection = createPaneSelection('lead', {
		id: () => id,
		path: (leadId) => (leadId ? openPath(leadId) : `${listPath}${page.url.search}`)
	});
</script>

<svelte:head><title>Leads · LeadKart</title></svelte:head>
<PageHeader title="Leads" />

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
					empty={filters.hasActive
						? { title: 'No lead matches', description: 'Try a different filter.' }
						: view === 'handover'
							? {
									title: 'Nothing to hand over',
									description: 'No lead is held by someone who left.'
								}
							: { title: 'No leads yet', description: 'Leads you buy or add show up here.' }}
				>
					{#snippet action()}
						{#if canAdd}
							<Button size="sm" onclick={() => (adding = true)}>
								<Icon icon={Plus} size="xs" /> Add lead
							</Button>
						{/if}
					{/snippet}
					{#snippet toolbar()}
						<div class="flex items-center gap-2">
							<div class="min-w-0 flex-1">
								<SearchInput
									value={filters.filters.q ?? ''}
									onSearch={(q) => filters.setFilter('q', q || undefined)}
									label="Search leads by name"
									placeholder="Search by name"
									maxlength={100}
								/>
							</div>
							<Button
								variant="secondary"
								size="sm"
								aria-expanded={filtersOpen}
								onclick={() => (filtersOpen = !filtersOpen)}
							>
								<Icon icon={Filter} size="xs" /> Filters
							</Button>
						</div>
						{#if filtersOpen}
							<FilterBar fields={LEAD_FILTER_FIELDS} urlFilters={filters} bind:open={filtersOpen} />
							<Combobox
								label="Owner"
								placeholder="Type a name"
								options={picker.options}
								value={filters.filters.assignee ?? ''}
								selectedLabel={chosenOwner.data?.get(filters.filters.assignee ?? '')?.display_name}
								clearable
								onValueChange={(v) => filters.setFilter('assignee', v || undefined)}
								onInput={(q) => picker.setQuery(q)}
								loading={picker.loading}
								emptyState={picker.emptyState}
							/>
						{/if}
						<FilterChips urlFilters={filters} />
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
					{#key id}<LeadDetail {id} />{/key}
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

<LeadFormSheet
	bind:open={adding}
	onOpenChange={(o) => (adding = o)}
	onCreated={(newId) =>
		// not-a-guard: opens the lead that was just added
		selection.open(newId)}
/>
