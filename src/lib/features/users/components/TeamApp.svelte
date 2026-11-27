<script lang="ts">
	/**
	 * The Team app: an AppFrame of the members list and the member beside it. The list is the company's
	 * directory, keyset-paged by Go and narrowed in the URL (status, role, reporting line, `reports_to`); the
	 * search box is the page's own text (a name stays out of the URL bar; Back restores it) and narrows the rows
	 * loaded. One pane on a phone: the member opens as the milk sheet. The same app serves an operator inside a
	 * company (`scope="operator"`), under the scope tree.
	 */
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import type { ResolvedPathname } from '$app/types';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import { ListPane, ListRow, SearchInput, StatusChips } from '#lib/components/data/index.ts';
	import { Select } from '#lib/components/form/index.ts';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import { Badge, Button, buttonVariants, EmptyState } from '#lib/components/ui/index.ts';
	import { Filter, Icon, UserPlus, Users, X } from '#lib/icons/index.ts';
	import {
		createDialogState,
		createUrlFilters,
		narrowList,
		type ListSearch
	} from '#lib/hooks/index.ts';
	import { userStatus } from '#lib/features/auth/index.ts';
	import { rolesListQuery } from '#lib/features/roles/index.ts';
	import type { PolicyRules } from '#lib/utils/password-policy.ts';
	import type { UserDto } from '../types';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import {
		leaverReportsQuery,
		memberNamesQuery,
		membersList,
		userStatusCountsQuery
	} from '../queries';
	import { createMemberPermissions } from '../member-permissions.svelte.ts';
	import {
		attributionName,
		reportsToInactiveManagerIn,
		stuckIdsOf
	} from '../view-models-lifecycle';
	import {
		matchesMemberSearch,
		memberRow,
		teamListParams,
		TEAM_SEARCH_MAX,
		type TeamUrlFilters
	} from '../view-models-team';
	import CreateUserDrawer from './CreateUserDrawer.svelte';
	import MemberDetail from './MemberDetail.svelte';

	type Props = {
		id?: string;
		search: ListSearch;
		scope?: 'own' | 'operator';
		/** The company being managed when it is not the caller's own (an operator inside a company). */
		passwordPolicy?: PolicyRules;
	};
	let { id, search, scope = 'own', passwordPolicy }: Props = $props();

	const filters = createUrlFilters<TeamUrlFilters>({
		status: { type: 'string', label: 'Status' },
		line: { type: 'string', label: 'Reporting line' },
		role: { type: 'string', label: 'Role' },
		reports_to: { type: 'string', label: 'Reports to' }
	});

	const may = createMemberPermissions();
	const createDialog = createDialogState();
	let filtersOpen = $state(false);

	const params = $derived(teamListParams(filters.filters));
	const members = membersList(() => params);
	const counts = userStatusCountsQuery();
	const rolesQuery = rolesListQuery();
	const roles = $derived(rolesQuery.data?.roles ?? []);
	// who still reports to a leaver (Go's `manager=inactive`): the "Manager left" flag on a row
	const stuck = leaverReportsQuery();
	const stuckIds = $derived(stuckIdsOf(stuck.data ?? []));
	// the member whose reports are listed is named from its id, never shown as one
	const chosenManager = memberNamesQuery(() =>
		params.filters.reports_to ? [params.filters.reports_to] : []
	);

	const text = $derived(search.value.trim().slice(0, TEAM_SEARCH_MAX));
	const shown = narrowList(members, () =>
		text ? (m: UserDto) => matchesMemberSearch(m, text) : null
	);
	const hasNarrowing = $derived(
		Boolean(text) ||
			params.status !== 'active' ||
			Boolean(params.filters.manager || params.filters.role || params.filters.reports_to)
	);

	const statusOptions = $derived([
		{ value: 'active', label: 'Active', count: counts.data?.active },
		{ value: 'inactive', label: 'Inactive', count: counts.data?.inactive }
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

	// the path of the list, or of one member in it
	const pathOf = (membershipId?: string) =>
		scope === 'operator'
			? resolve('/(app)/operator/scope/members/[[id=uuid]]', { id: membershipId })
			: resolve('/(app)/settings/users/[[id=uuid]]', { id: membershipId });
	/** The filters travel with every path; the open member's tab does not (a new member opens on Profile). */
	function filterQuery(): string {
		const keep = new SvelteURLSearchParams(page.url.search);
		keep.delete('tab');
		const query = keep.toString();
		return query ? `?${query}` : '';
	}
	const openPath = (membershipId: string) => `${pathOf(membershipId)}${filterQuery()}`;
	// not-a-guard: closing the open member returns to the list
	const closeDetail = () => void goto(`${pathOf()}${filterQuery()}` as ResolvedPathname);

	const empty = $derived(
		hasNarrowing
			? { title: 'No member matches', description: 'Try a different search or filter.' }
			: { title: 'No team members yet', description: 'Add your first member to start.' }
	);
</script>

<PageHeader title="Team" />

<div data-app-fit>
	<AppFrame
		bind:detailOpen={() => id !== undefined, (open) => !open && closeDetail()}
		detailTitle="Member"
	>
		{#snippet list()}
			<ListPane
				list={shown}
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
								maxlength={TEAM_SEARCH_MAX}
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
					{#if params.filters.reports_to}
						<div>
							<Button variant="tonal" size="sm" onclick={() => filters.clearFilter('reports_to')}>
								Reports to {attributionName(
									chosenManager.data ?? new Map(),
									params.filters.reports_to
								)}
								<Icon icon={X} size="xs" />
							</Button>
						</div>
					{/if}
				{/snippet}
				{#snippet row(member)}
					{@const r = memberRow(member, roles)}
					{@const s = userStatus(member.status)}
					<ListRow href={openPath(r.id)} current={r.id === id}>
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
			{#if id}
				{#key id}<MemberDetail {id} {openPath} {scope} />{/key}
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
