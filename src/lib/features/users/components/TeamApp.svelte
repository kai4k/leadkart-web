<script lang="ts">
	/**
	 * The Team app: an AppFrame of the members list and the member beside it. The list is the company's
	 * directory, keyset-paged by Go and narrowed in the URL (status, role, reporting line); the search box is the
	 * page's own text (a name stays out of the URL bar; Back restores it) and is Go's `?q=` search. The open
	 * member is a history entry (`createPaneSelection`: Back closes it), never the URL (a member's identifier stays
	 * out of the address bar, CLAUDE.md rule 10).
	 * One pane on a phone: the member opens as the milk sheet. The same app serves an operator inside a company
	 * (`scope="operator"`), under the scope tree.
	 */
	import { resolve } from '$app/paths';
	import { ListPane, ListRow, SearchInput, StatusChips } from '#lib/components/data/index.ts';
	import { Select } from '#lib/components/form/index.ts';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import { Badge, Button, buttonVariants, EmptyState } from '#lib/components/ui/index.ts';
	import { Filter, Icon, UserPlus, Users } from '#lib/icons/index.ts';
	import {
		createDialogState,
		createPaneSelection,
		createUrlFilters,
		type ListSearch
	} from '#lib/hooks/index.ts';
	import { userStatus } from '#lib/features/auth/index.ts';
	import { rolesListQuery } from '#lib/features/roles/index.ts';
	import type { PolicyRules } from '#lib/utils/password-policy.ts';
	import { SEARCH_MAX, serverSearchText } from '#lib/utils/search-text.ts';
	import type { Snippet } from 'svelte';
	import type { MemberHandover } from '../types';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import { leaverReportsQuery, membersList } from '../queries';
	import { createMemberPermissions } from '../member-permissions.svelte.ts';
	import { reportsToInactiveManagerIn, stuckIdsOf } from '../view-models-lifecycle';
	import {
		memberRow,
		roleNamesById,
		teamListParams,
		type TeamUrlFilters
	} from '../view-models-team';
	import CreateUserDrawer from './CreateUserDrawer.svelte';
	import MemberDetail from './MemberDetail.svelte';

	type Props = {
		search: ListSearch;
		scope?: 'own' | 'operator';
		/** The company being managed when it is not the caller's own (an operator inside a company). */
		passwordPolicy?: PolicyRules;
		/** A leaver's leads and tasks, drawn by the page (see `MemberDetail`). */
		handover?: Snippet<[MemberHandover]>;
	};
	let { search, scope = 'own', passwordPolicy, handover }: Props = $props();

	const filters = createUrlFilters<TeamUrlFilters>({
		status: { type: 'string', label: 'Status' },
		line: { type: 'string', label: 'Reporting line' },
		role: { type: 'string', label: 'Role' }
	});

	// the open member: a history entry whose state holds the id, never the URL (Back closes it)
	const selection = createPaneSelection('member');

	const may = createMemberPermissions();
	const createDialog = createDialogState();
	let filtersOpen = $state(false);

	const params = $derived(teamListParams(filters.filters));
	// the search is Go's (`?q=`, 2 to 100 characters): it reaches every member, and a page of hits pages like any list
	const q = $derived(serverSearchText(search.value));
	const members = membersList(() => ({
		status: params.status,
		filters: { ...params.filters, q }
	}));
	const rolesQuery = rolesListQuery();
	const roles = $derived(rolesQuery.data?.roles ?? []);
	// built once per catalogue: a row looks its roles up, it does not scan the catalogue per role
	const roleNames = $derived(roleNamesById(roles));
	// who still reports to a leaver (Go's `manager=inactive`): the "Manager left" flag on a row
	const stuck = leaverReportsQuery();
	const stuckIds = $derived(stuckIdsOf(stuck.data ?? []));

	const hasNarrowing = $derived(
		Boolean(q) ||
			params.status !== 'active' ||
			Boolean(params.filters.manager || params.filters.role)
	);

	const statusOptions = $derived([
		// the counts ride the list's first page (the whole company's, whatever the filters): one read for the screen
		{ value: 'active', label: 'Active', count: members.meta?.active },
		{ value: 'inactive', label: 'Inactive', count: members.meta?.inactive }
	]);

	const lineOptions = [
		{ value: 'none', label: 'No manager' },
		{ value: 'inactive', label: 'Manager has left' }
	];
	const roleOptions = $derived(roles.map((r) => ({ value: r.id, label: r.name })));

	/** The chip that is on is Active or Inactive; none on is All. */
	function setStatus(value: string | null) {
		filters.setFilter('status', value === null ? 'all' : value === 'active' ? undefined : value);
	}

	const empty = $derived(
		hasNarrowing
			? { title: 'No member matches', description: 'Try a different search or filter.' }
			: { title: 'No team members yet', description: 'Add your first member to start.' }
	);
</script>

<PageHeader title="Team" />

<div data-app-fit>
	<AppFrame bind:detailOpen={selection.detailOpen} detailTitle="Member">
		{#snippet list()}
			<ListPane
				list={members}
				app="team"
				title="Team"
				noun="team members"
				testId="team-list"
				rowKey={(m) => m.membership_id}
				{empty}
			>
				{#snippet action()}
					{#if scope === 'own'}
						<a
							href={resolve('/(app)/settings/users/hierarchy')}
							class={buttonVariants({ variant: 'ghost', size: 'sm' })}
						>
							<Icon icon={Users} size="xs" /> Hierarchy
						</a>
					{/if}
					{#if may.create}
						<Button size="sm" onclick={() => createDialog.show()}>
							<Icon icon={UserPlus} size="xs" /> Add member
						</Button>
					{/if}
				{/snippet}
				{#snippet toolbar()}
					<div class="flex items-center gap-2">
						<div class="min-w-0 flex-1">
							<SearchInput
								value={search.value}
								onSearch={(q) => (search.value = q)}
								label="Search team members"
								placeholder="Search by name, email, role…"
								maxlength={SEARCH_MAX}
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
					<StatusChips
						label="Filter members by status"
						options={statusOptions}
						value={params.status === 'all' ? null : params.status}
						onChange={setStatus}
					/>
					{#if filtersOpen}
						<div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
							<Select
								label="Reporting line"
								placeholder="Any"
								options={lineOptions}
								value={params.filters.manager ?? ''}
								onchange={(e) => filters.setFilter('line', e.currentTarget.value || undefined)}
							/>
							<Select
								label="Role"
								placeholder="Any role"
								options={roleOptions}
								value={params.filters.role ?? ''}
								onchange={(e) => filters.setFilter('role', e.currentTarget.value || undefined)}
							/>
						</div>
					{/if}
				{/snippet}
				{#snippet row(member)}
					{@const r = memberRow(member, roleNames)}
					{@const s = userStatus(member.status)}
					<ListRow onclick={() => selection.open(r.id)} current={r.id === selection.id}>
						{#snippet title()}{r.title}{/snippet}
						{#snippet sub()}{r.sub}{/snippet}
						{#snippet meta()}{r.roles}{/snippet}
						{#snippet amount()}
							<span class="inline-flex items-center gap-1">
								{#if reportsToInactiveManagerIn(member, stuckIds)}
									<Badge variant="warning" size="sm">Manager left</Badge>
								{/if}
								<Badge variant={s.variant} size="sm">{s.label}</Badge>
							</span>
						{/snippet}
					</ListRow>
				{/snippet}
			</ListPane>
		{/snippet}

		{#snippet detail()}
			{#if selection.id}
				{#key selection.id}<MemberDetail
						id={selection.id}
						onOpen={selection.drill}
						{scope}
						{handover}
					/>{/key}
			{:else}
				<EmptyState
					icon={Users}
					title="Pick a member"
					description="Their roles, manager and reporting history open here."
				/>
			{/if}
		{/snippet}
	</AppFrame>
</div>

<CreateUserDrawer
	bind:open={createDialog.open}
	onOpenChange={createDialog.onOpenChange}
	{passwordPolicy}
/>
