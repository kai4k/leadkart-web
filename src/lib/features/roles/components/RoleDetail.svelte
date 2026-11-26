<script lang="ts">
	/**
	 * One role, in the detail pane of the Roles app. Roles are LeadKart platform authority (owner ruling
	 * 2026-11-25): a company's admin reads them, and only an operator acting for LeadKart changes them. A caller who
	 * may not change the role sees it as plain text, never as disabled editors. The role's lifecycle is in the footer:
	 * a role is made inactive and can come back, it is never deleted (ADR 0073). The permission grid is grouped by
	 * module and says each scope tier (own, team, whole company) beside its name; the summary reads the tiers back.
	 */
	import { _ } from 'svelte-i18n';
	import { IdChip } from '#lib/components/data/index.ts';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import ActionFooter from '#lib/components/form/ActionFooter.svelte';
	import { Select } from '#lib/components/form/index.ts';
	import { Alert, Badge, Button, Card, Skeleton, Tabs } from '#lib/components/ui/index.ts';
	import { describeError } from '#lib/api/errors.ts';
	import { isBelowAdminTier, session } from '#lib/features/auth/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { useUrlTab } from '#lib/hooks/index.ts';
	import {
		reactivateRoleMutation,
		replaceRolePermissionsMutation,
		roleDetailQuery,
		rolesListQuery,
		setRoleParentMutation,
		updateRoleMutation
	} from '../queries.ts';
	import { isProtectedRole, roleKind, roleKindKey } from '../view-models.ts';
	import { createRolePermissions } from '../role-permissions.svelte.ts';
	import {
		unchangeablePermissions,
		mayConferPlatformManaged,
		ADMIN_TIER_ONLY,
		PLATFORM_MANAGED_ROLE,
		PLATFORM_RESERVED
	} from '../permissions-catalogue.ts';
	import DeactivateRoleDialog from './DeactivateRoleDialog.svelte';
	import PermissionList from './PermissionList.svelte';
	import PermissionTree from './PermissionTree.svelte';
	import RolePropertiesCard from './RolePropertiesCard.svelte';
	import RoleReadOnly from './RoleReadOnly.svelte';
	import ScopeSummary from './ScopeSummary.svelte';

	let { roleId: roleIdProp }: { roleId: string } = $props();
	// Derived, so a new `roleId` prop with the same id (every load re-run) is not a change of role: the effects
	// below that clear the banner and detach the mutations run only when the id itself changes.
	const roleId = $derived(roleIdProp);

	const TABS = ['overview', 'permissions'] as const;
	const urlTab = useUrlTab('overview', TABS);

	let selectedPerms = $state<string[]>([]);
	let error = $state<string | null>(null);
	let saved = $state(false);
	let deactivating = $state(false);

	// The banner belongs to the role on screen: navigating to another role clears it.
	$effect.pre(() => {
		void roleId;
		error = null;
		saved = false;
	});
	// The pane stays mounted across role ids. When the role changes the mutations are reset (below), so a save of
	// the role the user left reports through the global toast, not a banner for the wrong role; the callbacks here
	// only ever run for the role on screen.
	function bannerFor(fallback: string) {
		return {
			onSuccess: () => {
				saved = true;
			},
			onError: (err: unknown) => {
				error = describeError(err, {
					fallback,
					status: {
						403: "You don't have permission for this action.",
						404: 'This role was moved or no longer exists.',
						409: 'Conflicts with the current state.'
					}
				});
			}
		};
	}
	const query = roleDetailQuery(() => roleId);
	const role = $derived(query.data ?? null);
	const protectedRole = $derived(role ? isProtectedRole(role) : false);

	const may = createRolePermissions();
	// an inactive role is not edited (Go: it cannot be edited or be a parent); reactivate it first
	const canUpdate = $derived(!protectedRole && may.update && (role?.is_active ?? false));
	const canChangeLifecycle = $derived(!protectedRole && may.lifecycle);
	// Created once: the role id travels in the mutation variables.
	const updateMutation = updateRoleMutation();
	const replacePermsMutation = replaceRolePermissionsMutation();
	const parentMutation = setRoleParentMutation();
	const reactivateMutation = reactivateRoleMutation();
	useResetOnChange(
		() => roleId,
		updateMutation,
		replacePermsMutation,
		parentMutation,
		reactivateMutation
	);
	const isMutating = $derived(
		updateMutation.isPending || replacePermsMutation.isPending || parentMutation.isPending
	);

	// All roles in the tenant — for the parent picker. Exclude self and
	// protected roles (server rejects parenting either way).
	const rolesQuery = rolesListQuery();
	const parentCandidates = $derived(
		(rolesQuery.data?.roles ?? []).filter(
			(r) => r.id !== roleId && !r.is_system_default && !r.is_super_admin
		)
	);
	let selectedParent = $state('');
	$effect(() => {
		if (role) selectedParent = role.parent_role_id ?? '';
	});

	const parentDirty = $derived(role !== null && selectedParent !== (role.parent_role_id ?? ''));

	function saveParent() {
		if (!role || !canUpdate) return;
		error = null;
		saved = false;

		parentMutation.mutate(
			{ id: role.id, parent_role_id: selectedParent || null },
			bannerFor('Failed to update parent.')
		);
	}

	$effect(() => {
		if (role) selectedPerms = [...role.permissions];
	});

	// What Go would refuse per changed name (`authority.mayChangePermissions`), so one such name does not fail the whole
	// save without saying which: a platform-reserved name, and a name the caller does not hold. Inside another tenant
	// an operator acts with what `tenant.admin` implies there (every name that is not platform-reserved), whatever its
	// own list holds. A name the caller's own list holds is never refused here; Go still has the last word.
	const holds = (permission: string): boolean =>
		(session.capabilities?.effective_permissions.includes(permission) ?? false) ||
		(session.inTenantContext && !PLATFORM_RESERVED.has(permission));
	// Go lets a platform-managed name go from a COMPANY's role (a removal is outside the ceiling there): one a company
	// role still carries can be unticked, though never added again. LeadKart's own tenant keeps the ceiling.
	const removableManaged = (name: string): boolean =>
		PLATFORM_MANAGED_ROLE.has(name) &&
		(role?.permissions.includes(name) ?? false) &&
		(session.inCompanyScope || session.capabilities?.is_platform !== true);
	const refusedPermissions = $derived<Record<string, string>>({
		...Object.fromEntries(
			Object.entries(
				unchangeablePermissions(
					holds,
					{
						reserved: $_('pages.roles.platformReserved'),
						notHeld: $_('pages.roles.notHeld'),
						platformManaged: $_('pages.roles.platformManaged')
					},
					mayConferPlatformManaged(session.capabilities, session.inCompanyScope)
				)
			).filter(([name]) => !removableManaged(name))
		),
		// A role below the Administrator tier cannot contain an admin-tier-only name (Go: admin_tier_required): not offered.
		...(role !== null && isBelowAdminTier(role.hierarchy_level)
			? Object.fromEntries([...ADMIN_TIER_ONLY].map((n) => [n, $_('pages.roles.adminTierOnly')]))
			: {})
	});
	const permsDirty = $derived.by(() => {
		const r = role;
		if (r === null) return false;
		if (selectedPerms.length !== r.permissions.length) return true;
		return selectedPerms.some((p) => !r.permissions.includes(p));
	});

	// The Properties card reports to the pane's one banner.
	const propertiesBanner = bannerFor('Failed to save.');
	function startSave() {
		error = null;
		saved = false;
	}

	function savePerms() {
		if (!role || !canUpdate) return;
		error = null;
		saved = false;

		replacePermsMutation.mutate(
			{ id: role.id, permissions: selectedPerms },
			bannerFor('Failed to save permissions.')
		);
	}

	function reactivate() {
		if (!role) return;
		error = null;
		saved = false;
		reactivateMutation.mutate(role.id, {
			onError: (err: unknown) => {
				error = describeError(err, {
					fallback: 'Could not reactivate this role.',
					status: {
						403: "You don't have permission to reactivate this role.",
						404: 'This role was moved or no longer exists.',
						409: 'An active role already has this name. Rename or deactivate that one first.'
					}
				});
			}
		});
	}
</script>

<QueryState {query} noun="role" notFound="This role doesn't exist or you don't have access.">
	{#snippet skeleton()}
		<div class="flex flex-col gap-3 p-4">
			<Skeleton class="h-12 w-1/2" />
			<Skeleton class="h-32 w-full rounded-md" />
		</div>
	{/snippet}
	{#snippet children(role)}
		{@const kind = roleKind(roleKindKey(role))}
		<div class="flex min-h-full flex-col" data-testid="role-detail">
			<div class="flex flex-1 flex-col gap-4 p-4">
				<header class="flex items-start gap-3">
					<div class="min-w-0 flex-1">
						<h2 class="h5 truncate">{role.name}</h2>
						<p class="text-muted-foreground text-meta">Hierarchy level {role.hierarchy_level}</p>
						<IdChip value={role.id} label="role ID" />
					</div>
					<Badge variant={kind.variant}>{kind.label}</Badge>
					{#if !role.is_active}<Badge variant="warning">Inactive</Badge>{/if}
				</header>

				{#if protectedRole}
					<Alert variant="info"
						>This role is protected by the system. Properties and permissions can't be edited.</Alert
					>
				{:else if !role.is_active}
					<Alert variant="info"
						>This role is inactive: it confers nothing and can't be given to anyone.
						{#if may.lifecycle}Reactivate it to edit it.{/if}</Alert
					>
				{:else if !may.update && !session.inTenantContext}
					<p class="caption text-muted-foreground">{$_('pages.roles.readOnly')}</p>
				{/if}
				{#if error}<Alert variant="destructive">{error}</Alert>{/if}
				<!-- The live region is in the pane before its content, so the confirmation is announced (a region inserted together with its text often is not). -->
				<div role="status">
					{#if saved}<Alert variant="success" role="none">Saved.</Alert>{/if}
				</div>

				<Tabs.Root value={urlTab.value} onValueChange={urlTab.set}>
					<Tabs.List>
						<Tabs.Trigger value="overview">Overview</Tabs.Trigger>
						<Tabs.Trigger value="permissions">Permissions</Tabs.Trigger>
					</Tabs.List>

					<Tabs.Content value="overview">
						<div class="flex flex-col gap-4 pt-4">
							{#if canUpdate}
								<RolePropertiesCard
									{role}
									busy={isMutating}
									mutation={updateMutation}
									onStart={startSave}
									onSaved={propertiesBanner.onSuccess}
									onFailed={propertiesBanner.onError}
									onBanner={(line) => (error = line)}
								/>

								<Card.Root>
									<Card.Header>
										<Card.Title>Organizational hierarchy</Card.Title>
										<Card.Description
											>The role above this one in the org tree (one parent, ADR 0054). Used by
											hierarchy-scoped lists.</Card.Description
										>
									</Card.Header>
									<Card.Content class="stack stack-relaxed">
										<Select
											label="Parent role"
											name="parent_role_id"
											bind:value={selectedParent}
											options={[
												{ value: '', label: '— No parent —' },
												...parentCandidates.map((r) => ({ value: r.id, label: r.name }))
											]}
										/>
									</Card.Content>
									<Card.Footer>
										<Button
											disabled={!parentDirty || isMutating}
											loading={parentMutation.isPending}
											onclick={saveParent}>Save parent</Button
										>
									</Card.Footer>
								</Card.Root>
							{:else}
								<RoleReadOnly {role} />
							{/if}

							<Card.Root>
								<Card.Header>
									<Card.Title>Records this role reaches</Card.Title>
									<Card.Description
										>Own records, the holder's team, or the whole company, set by the read
										permissions.</Card.Description
									>
								</Card.Header>
								<Card.Content>
									<ScopeSummary permissions={canUpdate ? selectedPerms : role.permissions} />
								</Card.Content>
							</Card.Root>
						</div>
					</Tabs.Content>

					<Tabs.Content value="permissions">
						<div class="flex flex-col gap-4 pt-4">
							<Card.Root>
								<Card.Header>
									<Card.Title>Permissions</Card.Title>
									<Card.Description>
										{(canUpdate ? selectedPerms : role.permissions).length}
										{canUpdate
											? 'selected · changes apply together on save (the whole set is replaced).'
											: 'granted'}
									</Card.Description>
								</Card.Header>
								<Card.Content>
									{#if canUpdate}
										<PermissionTree
											selected={selectedPerms}
											refused={refusedPermissions}
											onChange={(next) => (selectedPerms = next)}
										/>
									{:else}
										<PermissionList permissions={role.permissions} />
									{/if}
								</Card.Content>
								{#if canUpdate}
									<Card.Footer>
										<Button
											disabled={!permsDirty || isMutating}
											loading={isMutating}
											onclick={savePerms}>Save permissions</Button
										>
									</Card.Footer>
								{/if}
							</Card.Root>
						</div>
					</Tabs.Content>
				</Tabs.Root>
			</div>

			{#if canChangeLifecycle}
				<div class="bg-card border-border sticky bottom-0 border-t px-4 py-3">
					<ActionFooter align="end" stack="none">
						{#if role.is_active}
							<Button variant="ghost" onclick={() => (deactivating = true)}>Deactivate</Button>
						{:else}
							<Button loading={reactivateMutation.isPending} onclick={reactivate}>Reactivate</Button
							>
						{/if}
					</ActionFooter>
				</div>
			{/if}
		</div>

		<DeactivateRoleDialog
			bind:open={deactivating}
			{role}
			onOpenChange={(o) => (deactivating = o)}
		/>
	{/snippet}
</QueryState>
