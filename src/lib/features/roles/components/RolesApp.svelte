<script lang="ts">
	/**
	 * The Roles app: an AppFrame of the roles and the role beside the list. The status (active, inactive or both)
	 * is in the URL; the search box is the page's own text and narrows the roles by name. One pane on a phone: the
	 * role opens as the milk sheet. The same app serves an operator inside a company (`scope="operator"`) as a
	 * section of the scope tree (its section nav is this frame's `nav`), where LeadKart staff create and change roles; a company's own admin reads them.
	 */
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import { ListPane, ListRow, SearchInput, StatusChips } from '#lib/components/data/index.ts';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import { Badge, buttonVariants, EmptyState } from '#lib/components/ui/index.ts';
	import { Icon, Plus, Shield } from '#lib/icons/index.ts';
	import {
		createPaneSelection,
		createUrlFilters,
		narrowList,
		type ListSearch
	} from '#lib/hooks/index.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import { SEARCH_MAX } from '#lib/utils/search-text.ts';
	import { rolesList } from '../queries';
	import { createRolePermissions } from '../role-permissions.svelte.ts';
	import { matchesRoleSearch, roleKind, roleKindKey, roleRow, roleStatusOf } from '../view-models';
	import RoleDetail from './RoleDetail.svelte';

	type Props = {
		id?: string;
		search: ListSearch;
		scope?: 'own' | 'operator';
		/**
		 * The area's section nav when the app is one section of a wider area (the company scope tree): it is the
		 * frame's nav pane, and the area heads the page, so the app draws no page header of its own (its list pane
		 * names it).
		 */
		nav?: Snippet;
	};
	let { id, search, scope = 'own', nav }: Props = $props();

	const filters = createUrlFilters<{ status: string | undefined }>({
		status: { type: 'string', label: 'Status' }
	});
	const may = createRolePermissions();

	const status = $derived(roleStatusOf(filters.filters.status));
	// Go sends the counts with every listing, whatever its status: the chips read the list's own (one read)
	const roles = rolesList(() => status);

	// a few dozen roles, Go answers them whole: the box narrows them here (the box stops at SEARCH_MAX)
	const text = $derived(search.value.trim());
	const shown = narrowList(roles, () => (text ? (r) => matchesRoleSearch(r, text) : null));

	const statusOptions = $derived([
		{ value: 'active', label: 'Active', count: roles.meta?.active },
		{ value: 'inactive', label: 'Inactive', count: roles.meta?.inactive }
	]);
	/** The chip that is on is Active or Inactive; none on is All. */
	const setStatus = (value: string | null) =>
		filters.setFilter('status', value === null ? 'all' : value === 'active' ? undefined : value);

	// the path of the list, or of one role in it
	const pathOf = (roleId?: string) =>
		scope === 'operator'
			? resolve('/(app)/operator/scope/roles/[[id=uuid]]', { id: roleId })
			: resolve('/(app)/settings/roles/[[id=uuid]]', { id: roleId });
	/** The status travels with every path; the open role's tab does not (a new role opens on Overview). */
	function filterQuery(): string {
		const keep = new SvelteURLSearchParams(page.url.search);
		keep.delete('tab');
		const query = keep.toString();
		return query ? `?${query}` : '';
	}
	const openPath = (roleId?: string) => `${pathOf(roleId)}${filterQuery()}`;
	// the open role is the route's id; opening and closing it are history entries (Back closes it)
	const selection = createPaneSelection('role', { id: () => id, path: openPath });

	const empty = $derived(
		text
			? { title: 'No role matches', description: 'Try a different name.' }
			: status === 'inactive'
				? { title: 'No inactive roles', description: 'A role you deactivate is listed here.' }
				: { title: 'No roles yet', description: 'Roles bundle permissions for members.' }
	);
</script>

{#if !nav}<PageHeader title="Roles" />{/if}

<div data-app-fit>
	<AppFrame {nav} bind:detailOpen={selection.detailOpen} detailTitle="Role">
		{#snippet list()}
			<ListPane
				list={shown}
				app="team"
				title="Roles"
				noun="roles"
				testId="roles-list"
				rowKey={(r) => r.id}
				{empty}
			>
				{#snippet action()}
					{#if may.create}
						<a
							href={resolve('/(app)/settings/roles/new')}
							class={buttonVariants({ variant: 'primary', size: 'sm' })}
						>
							<Icon icon={Plus} size="xs" /> Create role
						</a>
					{/if}
				{/snippet}
				{#snippet toolbar()}
					<SearchInput
						value={search.value}
						onSearch={(q) => (search.value = q)}
						label="Search roles"
						placeholder="Search by name"
						maxlength={SEARCH_MAX}
					/>
					<StatusChips
						label="Filter roles by status"
						options={statusOptions}
						value={status === 'all' ? null : status}
						onChange={setStatus}
					/>
				{/snippet}
				{#snippet row(role)}
					{@const r = roleRow(role)}
					{@const kind = roleKind(roleKindKey(role))}
					<ListRow href={openPath(r.id)} onclick={selection.linkClick(r.id)} current={r.id === id}>
						{#snippet title()}{r.title}{/snippet}
						{#snippet sub()}{r.sub}{/snippet}
						{#snippet amount()}
							<span class="inline-flex items-center gap-1">
								{#if !role.is_active}<Badge variant="warning" size="sm">Inactive</Badge>{/if}
								<Badge variant={kind.variant} size="sm">{kind.label}</Badge>
							</span>
						{/snippet}
					</ListRow>
				{/snippet}
			</ListPane>
		{/snippet}

		{#snippet detail()}
			{#if id}
				{#key id}<RoleDetail roleId={id} />{/key}
			{:else}
				<EmptyState
					icon={Shield}
					title="Pick a role"
					description="Its permissions and who it reaches open here."
				/>
			{/if}
		{/snippet}
	</AppFrame>
</div>
