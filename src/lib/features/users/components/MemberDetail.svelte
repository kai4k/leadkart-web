<script lang="ts">
	/**
	 * One member, in the detail pane: who they are, who they report to, their roles and permission overrides,
	 * their direct reports and the history of their reporting line. The footer carries what the caller may do to
	 * the member: deactivate; for a leaver, hand over their work, move their reports, or reactivate (nobody is
	 * deleted). Each action shows when its Go permission is held; Go's per-target refusal (`insufficient_rank`,
	 * `self_modification_forbidden`) is said by the dialog that asked.
	 */
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { IdentityCell, ListRow } from '#lib/components/data/index.ts';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import ActionFooter from '#lib/components/form/ActionFooter.svelte';
	import {
		Badge,
		Button,
		DescriptionList,
		EmptyState,
		Skeleton,
		Tabs,
		type DescriptionItem
	} from '#lib/components/ui/index.ts';
	import { Edit, Icon, Inbox, Lock, Shield, UserPlus, Users } from '#lib/icons/index.ts';
	import { displayName, userStatus } from '#lib/features/auth/index.ts';
	import { rolesListQuery } from '#lib/features/roles/index.ts';
	import { useUrlTab } from '#lib/hooks/index.ts';
	import { formatDate } from '#lib/utils/format.ts';
	import {
		directReportsQuery,
		memberNamesQuery,
		reactivateUserMutation,
		removeManagerMutation,
		userDetailQuery,
		usersListQuery
	} from '../queries';
	import { createMemberPermissions } from '../member-permissions.svelte.ts';
	import { userRoleBadges } from '../view-models';
	import { attributionName } from '../view-models-lifecycle';
	import DeactivateUserDialog from './DeactivateUserDialog.svelte';
	import ManagerSelectorDrawer from './ManagerSelectorDrawer.svelte';
	import PermissionOverridesPanel from './PermissionOverridesPanel.svelte';
	import ReportingHistory from './ReportingHistory.svelte';
	import RoleAssignmentDrawer from './RoleAssignmentDrawer.svelte';
	import TransferReportsDialog from './TransferReportsDialog.svelte';

	type Props = {
		id: string;
		/** The path of another member in the same app, filters kept. */
		openPath: (membershipId: string) => string;
		/** `scope`: an operator inside a company. Writes outside the identity tree are Go's 403 there, so no handover. */
		scope?: 'own' | 'operator';
	};
	let { id, openPath, scope = 'own' }: Props = $props();

	const TABS = ['profile', 'access', 'team'] as const;
	const urlTab = useUrlTab('profile', TABS);

	const detail = userDetailQuery(() => id);
	const may = createMemberPermissions();
	const rolesQuery = rolesListQuery();
	const roles = $derived(rolesQuery.data?.roles ?? []);
	const reactivate = reactivateUserMutation();
	const removeManager = removeManagerMutation();

	const user = $derived(detail.data ?? null);
	const manager = memberNamesQuery(() => (user?.reports_to ? [user.reports_to] : []));
	const reports = directReportsQuery(() => id);
	const reportList = $derived(reports.data ?? []);

	let deactivating = $state(false);
	let rolesOpen = $state(false);
	let managerOpen = $state(false);
	let overridesOpen = $state(false);
	let transferring = $state(false);

	// the full roster (inactive too: the manager picker offers the active ones, the transfer names the reports) is
	// read only when a surface that needs it opens, never for a plain look at a member
	const rosterQuery = usersListQuery(
		() => managerOpen || transferring,
		() => 'all'
	);
	const roster = $derived(rosterQuery.data ?? []);

	// a leaver's reports wait for someone to move them: only a caller who may do it is offered it
	const canMoveReports = $derived(
		may.update && user?.status === 'inactive' && reportList.length > 0
	);

	function facts(member: NonNullable<typeof user>): DescriptionItem[] {
		return [
			{ label: 'Email', value: member.email, span: 2 },
			{ label: 'Designation', value: member.designation },
			{ label: 'Department', value: member.department },
			{ label: 'Joined', value: member.joined_at ? formatDate(member.joined_at) : null },
			...(member.left_at ? [{ label: 'Left', value: formatDate(member.left_at) }] : []),
			...(member.status_message
				? [{ label: 'Status message', value: member.status_message, span: 2 as const }]
				: [])
		];
	}

	// not-a-guard: opens the leaver's handover page; Go decides what the caller may read there
	const openHandover = (membershipId: string) =>
		void goto(resolve('/(app)/settings/users/[id=uuid]/handover', { id: membershipId }));
</script>

<QueryState query={detail} noun="member" notFound="This member is no longer available to you.">
	{#snippet skeleton()}
		<div class="flex flex-col gap-3 p-4">
			<Skeleton class="h-12 w-1/2" />
			<Skeleton class="h-32 w-full rounded-md" />
		</div>
	{/snippet}
	{#snippet children(member)}
		{@const status = userStatus(member.status)}
		<div class="flex min-h-full flex-col" data-testid="member-detail">
			<div class="flex flex-1 flex-col gap-4 p-4">
				<header class="flex items-start gap-3">
					<div class="min-w-0 flex-1">
						<IdentityCell name={displayName(member)} subtitle={member.email} />
					</div>
					<Badge variant={status.variant}>{status.label}</Badge>
				</header>

				<Tabs.Root value={urlTab.value} onValueChange={urlTab.set}>
					<Tabs.List>
						<Tabs.Trigger value="profile">Profile</Tabs.Trigger>
						<Tabs.Trigger value="access">Roles & permissions</Tabs.Trigger>
						<Tabs.Trigger value="team">Reports</Tabs.Trigger>
					</Tabs.List>

					<Tabs.Content value="profile">
						<div class="flex flex-col gap-4 pt-4">
							<DescriptionList items={facts(member)} />

							<section aria-labelledby="line-heading" class="flex flex-col gap-2">
								<h3 id="line-heading" class="h6">Reports to</h3>
								{#if member.reports_to}
									<div class="flex items-center gap-2">
										<Icon icon={Users} size="sm" class="text-muted-foreground" />
										<span class="min-w-0 flex-1 truncate text-sm" data-testid="member-manager">
											{attributionName(manager.data ?? new Map(), member.reports_to)}
										</span>
										{#if may.update}
											<Button variant="ghost" size="sm" onclick={() => (managerOpen = true)}>
												<Icon icon={Edit} size="xs" /> Change
											</Button>
											<Button
												variant="ghost"
												size="sm"
												loading={removeManager.isPending}
												disabled={removeManager.isPending}
												onclick={() => removeManager.mutate(member.membership_id)}
											>
												Remove
											</Button>
										{/if}
									</div>
								{:else}
									<EmptyState
										icon={Users}
										title="No manager"
										description="Give this member a manager so they sit in the reporting hierarchy."
									>
										{#snippet action()}
											{#if may.update}
												<Button size="sm" onclick={() => (managerOpen = true)}>
													<Icon icon={UserPlus} size="xs" /> Assign manager
												</Button>
											{/if}
										{/snippet}
									</EmptyState>
								{/if}
							</section>
						</div>
					</Tabs.Content>

					<Tabs.Content value="access">
						<div class="flex flex-col gap-4 pt-4">
							<section aria-labelledby="roles-heading" class="flex flex-col gap-2">
								<div class="flex items-center gap-2">
									<h3 id="roles-heading" class="h6 flex-1">Roles</h3>
									{#if may.manageRoles}
										<Button size="sm" variant="secondary" onclick={() => (rolesOpen = true)}>
											<Icon icon={Shield} size="xs" /> Manage roles
										</Button>
									{/if}
								</div>
								{#if member.role_ids.length === 0}
									<p class="text-muted-foreground text-sm">
										No roles yet. A role gives the member their permissions.
									</p>
								{:else}
									<ul class="flex flex-wrap gap-2">
										{#each userRoleBadges(member, roles) as r (r.id)}
											<li><Badge variant="brand">{r.name}</Badge></li>
										{/each}
									</ul>
								{/if}
							</section>

							<!-- not offered while `may.overrides` is off: member-permissions.svelte.ts says what it waits for -->
							{#if may.overrides}
								<section aria-labelledby="overrides-heading" class="flex flex-col gap-2">
									<div class="flex items-center gap-2">
										<h3 id="overrides-heading" class="h6 flex-1">Permission overrides</h3>
										<Button size="sm" variant="secondary" onclick={() => (overridesOpen = true)}>
											<Icon icon={Lock} size="xs" /> Edit overrides
										</Button>
									</div>
									<p class="text-muted-foreground text-sm">
										Granted permissions add to the roles, revoked ones take away what a role would
										give.
									</p>
								</section>
							{/if}
						</div>
					</Tabs.Content>

					<Tabs.Content value="team">
						<div class="flex flex-col gap-4 pt-4">
							<section aria-labelledby="reports-heading" class="flex flex-col gap-2">
								<h3 id="reports-heading" class="h6">
									Direct reports{reports.isSuccess ? ` (${reportList.length})` : ''}
								</h3>
								{#if reports.isPending}
									<Skeleton class="h-12 w-full rounded-md" />
								{:else if reportList.length === 0}
									<p class="text-muted-foreground text-sm">Nobody reports to this member.</p>
								{:else}
									<ul class="m-0 flex list-none flex-col p-0">
										{#each reportList as report (report.membership_id)}
											{@const rs = userStatus(report.status)}
											<li>
												<ListRow href={openPath(report.membership_id)}>
													{#snippet title()}{displayName(report)}{/snippet}
													{#snippet sub()}{report.designation || report.email}{/snippet}
													{#snippet amount()}<Badge variant={rs.variant} size="sm">{rs.label}</Badge
														>{/snippet}
												</ListRow>
											</li>
										{/each}
									</ul>
								{/if}
							</section>

							<ReportingHistory membershipId={member.membership_id} />
						</div>
					</Tabs.Content>
				</Tabs.Root>
			</div>

			{#if (may.deactivate && member.status === 'active') || member.status === 'inactive'}
				<div class="bg-card border-border sticky bottom-0 border-t px-4 py-3">
					<ActionFooter align="between" stack="none">
						{#if member.status === 'active'}
							<Button variant="ghost" onclick={() => (deactivating = true)}>Deactivate</Button>
						{:else}
							<span class="flex flex-wrap gap-2">
								{#if may.handover && scope === 'own'}
									<Button variant="secondary" onclick={() => openHandover(member.membership_id)}>
										<Icon icon={Inbox} size="sm" /> Hand over work
									</Button>
								{/if}
								{#if canMoveReports}
									<Button variant="secondary" onclick={() => (transferring = true)}>
										<Icon icon={Users} size="sm" /> Move reports
									</Button>
								{/if}
							</span>
							{#if may.reactivate}
								<Button
									loading={reactivate.isPending}
									disabled={reactivate.isPending}
									onclick={() => reactivate.mutate(member.membership_id)}
								>
									<Icon icon={UserPlus} size="sm" /> Reactivate
								</Button>
							{/if}
						{/if}
					</ActionFooter>
				</div>
			{/if}
		</div>

		<DeactivateUserDialog
			bind:open={deactivating}
			user={member}
			onOpenChange={(o) => (deactivating = o)}
			onDeactivated={() => {
				// L8: offered, never required: the deactivation is done and was not held up by it
				if (may.update && reportList.length > 0) transferring = true;
			}}
		/>
		<TransferReportsDialog
			{roster}
			bind:open={transferring}
			user={member}
			onOpenChange={(o) => (transferring = o)}
		/>
		<RoleAssignmentDrawer
			roleList={roles}
			bind:open={rolesOpen}
			user={member}
			onOpenChange={(o) => (rolesOpen = o)}
		/>
		<ManagerSelectorDrawer
			userList={roster}
			roleList={roles}
			bind:open={managerOpen}
			user={member}
			onOpenChange={(o) => (managerOpen = o)}
		/>
		<PermissionOverridesPanel
			bind:open={overridesOpen}
			user={member}
			onOpenChange={(o) => (overridesOpen = o)}
		/>
	{/snippet}
</QueryState>
