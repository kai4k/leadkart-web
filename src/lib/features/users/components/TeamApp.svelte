<script lang="ts">
	/**
	 * The Team app: an AppFrame of the members list and the member beside it. The list is the company's
	 * directory, keyset-paged by Go and narrowed in the URL (status, role, reporting line); the search box is the
	 * page's own text (a name stays out of the URL bar; Back restores it) and is Go's `?q=` search. The open
	 * member is a history entry (`createPaneSelection`: Back closes it), never the URL (a member's identifier stays
	 * out of the address bar, CLAUDE.md rule 10).
	 * One pane on a phone: the member opens as the milk sheet. The same app serves an operator inside a company
	 * (`scope="operator"`), as a section of the scope tree (its section nav is this frame's `nav`).
	 */
	import { resolve } from '$app/paths';
	import {
		ListPane,
		ListRow,
		ListToolbar,
		StatusChips,
		type FilterBarField
	} from '#lib/components/data/index.ts';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import { focusOnClose } from '#lib/components/ui/overlay-focus.ts';
	import {
		Badge,
		Button,
		buttonVariants,
		EmptyState,
		StatusPill
	} from '#lib/components/ui/index.ts';
	import { Icon, UserCheck, UserPlus, Users } from '#lib/icons/index.ts';
	import ImportAction from '#lib/components/data/ImportAction.svelte';
	import {
		createDialogState,
		createListSort,
		createPaneSelection,
		createUrlFilters,
		type ListSearch
	} from '#lib/hooks/index.ts';
	import { NAV_ROUTES } from '#lib/config/nav.ts';
	import { USER_STATUS_OPTIONS, session } from '#lib/features/auth/index.ts';
	import { pastImportsList } from '#lib/features/imports/index.ts';
	import { rolesListQuery } from '#lib/features/roles/index.ts';
	import type { PolicyRules } from '#lib/utils/password-policy.ts';
	import { SEARCH_MAX, serverSearchText } from '#lib/utils/search-text.ts';
	import type { Snippet } from 'svelte';
	import type { MemberHandover } from '../types';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import { TEAM_URL_FILTERS } from '../filter-fields';
	import { leaverReportsQuery, membersList } from '../queries';
	import { createMemberPermissions } from '../member-permissions.svelte.ts';
	import { reportsToLeaverIn, stuckIdsOf } from '../view-models-lifecycle';
	import {
		importFilterOptions,
		MEMBER_PANE,
		memberRow,
		roleNamesById,
		teamListParams,
		EMPLOYMENT_TYPES,
		TEAM_SORT,
		type TeamUrlFilters
	} from '../view-models-team';
	import CreateUserDrawer from './CreateUserDrawer.svelte';
	import MemberDetail from './MemberDetail.svelte';

	// fetched when first opened: the activation list and its one-time result stay out of the page's own chunks
	const loadActivateMembersSheet = () =>
		import('../activation-surfaces').then((m) => ({ default: m.ActivateMembersSheet }));

	type Props = {
		search: ListSearch;
		scope?: 'own' | 'operator';
		/** The company being managed when it is not the caller's own (an operator inside a company). */
		passwordPolicy?: PolicyRules;
		/** A leaver's leads and tasks, drawn by the page (see `MemberDetail`). */
		handover?: Snippet<[MemberHandover]>;
		/** What a member holds today (lead and task counts), for the mark-as-left dialog's tray. */
		holdings?: Snippet<[MemberHandover]>;
		/**
		 * The area's section nav when the app is one section of a wider area (the company scope tree): it is the
		 * frame's nav pane, and the area heads the page, so the app draws no page header of its own (its list pane
		 * names it).
		 */
		nav?: Snippet;
	};
	let { search, scope = 'own', passwordPolicy, handover, holdings, nav }: Props = $props();

	const filters = createUrlFilters<TeamUrlFilters>(TEAM_URL_FILTERS);

	// the open member: a history entry whose state holds the id, never the URL (Back closes it)
	const selection = createPaneSelection(MEMBER_PANE);

	const may = createMemberPermissions();
	const createDialog = createDialogState();
	let filtersOpen = $state(false);
	let activating = $state(false);
	// where focus goes when the activation result closes (its opener, the sheet, closed first): Activate members, or
	// the list's heading once nobody is left to activate and the button has gone
	let activateButton = $state<HTMLElement | null>(null);
	let listHeading = $state<HTMLElement | null>(null);

	const sort = createListSort(TEAM_SORT);

	const params = $derived(teamListParams({ ...filters.filters, sort: sort.value }));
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
	// who still reports to a leaver (Go's `manager=left`): the "Manager left" flag on a row
	const stuck = leaverReportsQuery();
	const stuckIds = $derived(stuckIdsOf(stuck.data ?? []));

	// the company's past team imports (the Import filter's choices): read only by a caller who may import, and only
	// once the filters open or the URL names an import (its chip's label), never on every visit
	const imports = pastImportsList(
		() => 'users',
		() => may.import && (filtersOpen || Boolean(params.filters.import_id))
	);

	const hasNarrowing = $derived(
		Boolean(q) ||
			params.status !== 'active' ||
			Boolean(
				params.filters.manager ||
				params.filters.role ||
				params.filters.import_id ||
				params.filters.employment_type ||
				params.filters.department
			)
	);

	const statusOptions = $derived([
		// the counts ride the list's first page (the whole company's, whatever the filters): one read for the screen
		{ value: 'active', label: 'Active', count: members.meta?.active },
		{ value: 'inactive', label: 'Inactive', count: members.meta?.inactive },
		{ value: 'left', label: 'Left', count: members.meta?.left }
	]);

	// the filter bar's fields: its chips read these labels (a role's name, never its id in the URL)
	const fields = $derived<FilterBarField[]>([
		{
			key: 'line',
			label: 'Reporting line',
			type: 'select',
			options: [
				{ value: 'none', label: 'No manager' },
				{ value: 'left', label: 'Manager has left' }
			]
		},
		{
			key: 'role',
			label: 'Role',
			type: 'select',
			options: roles.map((r) => ({ value: r.id, label: r.name }))
		},
		{
			key: 'type',
			label: 'Employment type',
			type: 'select',
			options: [...EMPLOYMENT_TYPES]
		},
		{ key: 'department', label: 'Department', type: 'text', maxLength: 120 },
		...(may.import
			? [
					{
						key: 'import',
						label: 'Import',
						type: 'select' as const,
						options: importFilterOptions(imports.items)
					}
				]
			: [])
	]);

	/** The chip that is on is Active or Inactive; none on is All. */
	function setStatus(value: string | null) {
		filters.setFilter('status', value === null ? 'all' : value === 'active' ? undefined : value);
	}

	// switched-off members to bring back (ADR 0079): offered on the Inactive chip to a caller who may activate here
	const inactiveCount = $derived(members.meta?.inactive ?? 0);
	const offerActivation = $derived(
		params.status === 'inactive' && may.activateIn(scope) && inactiveCount > 0
	);

	const empty = $derived(
		hasNarrowing
			? { title: 'No member matches', description: 'Try a different search or filter.' }
			: { title: 'No team members yet', description: 'Add your first member to start.' }
	);
</script>

{#if !nav}<PageHeader title="Team" />{/if}

<div data-app-fit>
	<AppFrame {nav} bind:detailOpen={selection.detailOpen} detailTitle="Member">
		{#snippet list()}
			<ListPane
				list={members}
				app="team"
				title="Team"
				noun="team members"
				testId="team-list"
				rowKey={(m) => m.membership_id}
				{empty}
				bind:heading={listHeading}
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
					{#if offerActivation}
						<Button
							size="sm"
							variant="secondary"
							bind:ref={activateButton}
							onclick={() => (activating = true)}
						>
							<Icon icon={UserCheck} size="xs" /> Activate members
						</Button>
					{/if}
					{#if scope === 'operator'}
						<ImportAction
							route={NAV_ROUTES.scopeMembersImport}
							caps={session.capabilities}
							inTenantContext={session.inTenantContext}
							label="Import team"
							href={resolve('/(app)/operator/scope/members/import')}
						/>
					{:else}
						<ImportAction
							route={NAV_ROUTES.teamImport}
							caps={session.capabilities}
							inTenantContext={session.inTenantContext}
							label="Import team"
							href={resolve('/(app)/settings/users/import')}
						/>
					{/if}
					{#if may.create}
						<Button size="sm" onclick={() => createDialog.show()}>
							<Icon icon={UserPlus} size="xs" /> Add member
						</Button>
					{/if}
				{/snippet}
				{#snippet toolbar()}
					<ListToolbar
						search={{
							value: search.value,
							onSearch: (q) => (search.value = q),
							label: 'Search team members',
							placeholder: 'Search by name, email, role…',
							maxlength: SEARCH_MAX
						}}
						{fields}
						urlFilters={filters}
						{sort}
						bind:filtersOpen
					>
						{#snippet status()}
							<StatusChips
								label="Filter members by status"
								options={statusOptions}
								value={params.status === 'all' ? null : params.status}
								onChange={setStatus}
							/>
						{/snippet}
					</ListToolbar>
				{/snippet}
				{#snippet row(member)}
					{@const r = memberRow(member, roleNames)}
					<ListRow onclick={() => selection.open(r.id)} current={r.id === selection.id}>
						{#snippet title()}{r.title}{/snippet}
						{#snippet sub()}{r.sub}{/snippet}
						{#snippet meta()}{r.roles}{/snippet}
						{#snippet amount()}
							<span class="inline-flex items-center gap-1">
								{#if r.workWaiting}
									<Badge variant="warning" size="sm">Work waiting</Badge>
								{/if}
								{#if reportsToLeaverIn(member, stuckIds)}
									<Badge variant="warning" size="sm">Manager left</Badge>
								{/if}
								<StatusPill value={member.status} options={USER_STATUS_OPTIONS} />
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
						{holdings}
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
	onReturning={may.mayReactivateIn(scope)
		? (email: string) => {
				// Go names no member: every member, searched by the email typed, with no role or reporting-line
				// filter left to hide them (one navigation); the member pane says why when Reactivate is not this caller's
				createDialog.close();
				filters.setMany({ status: 'all' }, { clearOthers: true });
				search.value = email;
			}
		: undefined}
/>

<LazyComponent
	load={loadActivateMembersSheet}
	when={activating}
	onerror={() => (activating = false)}
	props={{
		open: activating,
		onOpenChange: (o: boolean) => (activating = o),
		filters: { q, role: params.filters.role, import_id: params.filters.import_id },
		count: inactiveCount,
		roleNames,
		onResultCloseAutoFocus: focusOnClose(() => [activateButton, listHeading])
	}}
/>
