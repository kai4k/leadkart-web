<script lang="ts">
	/**
	 * One member, in the detail pane: who they are, who they report to, their roles and permission overrides,
	 * their direct reports and the history of their reporting line. The footer carries what the caller may do to
	 * the member, per state (`memberActions`, ADR 0079): switch off or mark as left; activate a switched-off
	 * member; for a leaver, reactivate, hand over their work (its own tab here, never a page of its own: a member's
	 * identifier is not in the URL) or move their reports (nobody is deleted). Each action shows when its Go
	 * permission is held; Go's per-target refusal (`insufficient_rank`,
	 * `self_modification_forbidden`) is said by the dialog that asked.
	 */
	import type { Snippet } from 'svelte';
	import { _ } from 'svelte-i18n';
	import { ListRow } from '#lib/components/data/index.ts';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import DetailPane, { detailSkeleton } from '#lib/components/layout/DetailPane.svelte';
	import { Avatar } from '#lib/components/ui/avatar/index.ts';
	import {
		Badge,
		Button,
		DescriptionList,
		EmptyState,
		Skeleton,
		StatusPill,
		Tabs,
		type DescriptionItem
	} from '#lib/components/ui/index.ts';
	import { Edit, Icon, Inbox, Lock, Shield, UserPlus, Users } from '#lib/icons/index.ts';
	import { displayName, session, USER_STATUS_OPTIONS } from '#lib/features/auth/index.ts';
	import {
		AccountRecoveryActions,
		loadResetPasswordDialog
	} from '#lib/features/account-recovery/index.ts';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import { focusOnClose } from '#lib/components/ui/overlay-focus.ts';
	import { rolesListQuery } from '#lib/features/roles/index.ts';
	import { formatDate } from '#lib/utils/format.ts';
	import { phoneLabel } from '#lib/utils/indian-formats.ts';
	import { initials } from '#lib/utils/person-name.ts';
	import {
		activateMembersMutation,
		directReportsQuery,
		memberNamesQuery,
		memberRecovery,
		reactivateUserMutation,
		removeManagerMutation,
		retryHandoverMutation,
		userDetailQuery
	} from '../queries';
	import type { Activation } from '../activation.svelte.ts';
	import type * as Surfaces from '../activation-surfaces';
	import { useActivationLeaveGuard } from '../activation-guard.svelte.ts';
	import { handoverMoving, handoverNameIds, nameLookup } from '../view-models-handover';
	import HandoverTray from './HandoverTray.svelte';
	import { createMemberPermissions } from '../member-permissions.svelte.ts';
	import type { MemberHandover } from '../types';
	import {
		memberActions,
		mayRecover,
		reactivateRefusal,
		userRoleBadges,
		type MemberActionKey
	} from '../view-models';
	import { employmentTypeLabel } from '../view-models-team';
	import { EmployeeDocumentsPanel } from '#lib/features/employee-documents/index.ts';
	import { codeCopy } from '#lib/api/code-copy.ts';
	import { attributionName } from '../view-models-lifecycle';
	import MarkAsLeftDialog from './MarkAsLeftDialog.svelte';
	import ManagerSelectorDrawer from './ManagerSelectorDrawer.svelte';
	import PermissionOverridesPanel from './PermissionOverridesPanel.svelte';
	import ReportingHistory from './ReportingHistory.svelte';
	import RoleAssignmentDrawer from './RoleAssignmentDrawer.svelte';
	import TransferReportsDialog from './TransferReportsDialog.svelte';

	const loadSwitchOffDialog = () => import('./SwitchOffDialog.svelte');
	const loadMobileDialog = () => import('./MemberMobileDialog.svelte');
	const loadEmploymentDialog = () => import('./MemberEmploymentDialog.svelte');

	type Props = {
		id: string;
		/** Open another member (a direct report) in the same pane. */
		onOpen: (membershipId: string) => void;
		/** `scope`: an operator inside a company. Writes outside the identity tree are Go's 403 there, so no handover. */
		scope?: 'own' | 'operator';
		/**
		 * A leaver's leads and tasks, drawn by the page that composes this app: leads and tasks already depend on
		 * this feature, so it cannot import their panels. Without it the member has no handover tab.
		 */
		handover?: Snippet<[MemberHandover]>;
		/** What the member holds today (lead and task counts), drawn into the mark-as-left dialog's tray. */
		holdings?: Snippet<[MemberHandover]>;
	};
	let { id, onOpen, scope = 'own', handover, holdings }: Props = $props();

	// the open tab is the pane's own state: a member always opens on Profile
	let tab = $state<'profile' | 'access' | 'team' | 'work'>('profile');

	const detail = userDetailQuery(() => id);
	const may = createMemberPermissions();
	const rolesQuery = rolesListQuery();
	const roles = $derived(rolesQuery.data?.roles ?? []);
	const reactivate = reactivateUserMutation();
	const removeManager = removeManagerMutation();
	// a switched-off member is brought back as an activation of one (ADR 0079): the result shows the password once
	const activateMutation = activateMembersMutation();
	let activation = $state.raw<Activation | null>(null);
	// leaving mid-run, or with the password on screen not yet saved, asks first (review I2)
	useActivationLeaveGuard(() => activation);
	// the chunk's promise is kept before anything is awaited, so a second click while it loads waits on the same one
	// activation (whose run refuses a second start) instead of making its own (review I-2)
	let pending = $state.raw<Promise<Activation> | null>(null);
	// the activation and its one-time result come in one lazy chunk, fetched on the first Activate: the result dialog is
	// drawn from the very chunk that made the activation, so it cannot fail to arrive once the password exists
	let surfaces = $state.raw<typeof Surfaces | null>(null);
	// the pane's heading: where focus goes when the result closes (the member is active by then, Activate is gone)
	let paneHeading = $state<HTMLElement | null>(null);
	async function activate() {
		pending ??= import('../activation-surfaces').then(
			(m) => {
				surfaces = m;
				return m.createActivation(activateMutation);
			},
			(err: unknown) => {
				// a chunk that failed to load is asked for again on the next click, never left busy
				pending = null;
				throw err;
			}
		);
		activation = await pending;
		await activation.selected([id]);
	}

	const user = $derived(detail.data ?? null);
	const manager = memberNamesQuery(() => (user?.reports_to ? [user.reports_to] : []));
	// the hand-over tray names who took the work and the reports (LVR-M12)
	const handoverNames = memberNamesQuery(() =>
		user?.handover ? handoverNameIds(user.handover) : []
	);
	const nameOf = $derived(nameLookup(handoverNames.data));
	const retry = retryHandoverMutation();
	const reports = directReportsQuery(() => id);
	const reportList = $derived(reports.data ?? []);

	// the admin's credential actions (ADR 0078): an operator inside a company is refused (`tenant_scope_not_supported`)
	/**
	 * an active member who is not the caller, not an owner or super-admin, and strictly below the caller's rank (what
	 * Go requires; it stays the authority and answers a refusal for anything else, such as a multi-company member)
	 */
	const canRecover = $derived(
		scope === 'own' &&
			may.recoverAccounts &&
			user?.status === 'active' &&
			user.membership_id !== session.principal?.membershipId &&
			mayRecover(user, roles, session.capabilities?.rank ?? Number.POSITIVE_INFINITY)
	);

	/**
	 * a leaver the caller may bring back (ADR 0078, re-review 2: reactivation issues a fresh temporary password, so it is
	 * the reset's authority). `mayReactivateIn` is who may reactivate in this company at all; `reactivateRefusal` is
	 * Go's per-target rule (`MayReturnMember`): undefined = not this caller's to do, null = offered, a code = what Go
	 * would refuse with, said in the pane (the Add member sheet's "Find them in Team" can land here).
	 */
	const reactivation = $derived(
		user?.status === 'left' && may.mayReactivateIn(scope)
			? reactivateRefusal(user, roles, {
					scope,
					callerRank: session.capabilities?.rank ?? Number.POSITIVE_INFINITY,
					ownership: may.ownership,
					superUser: may.superUser
				})
			: undefined
	);
	const canReactivate = $derived(reactivation === null);
	const reactivateRefusalLine = $derived(reactivation ? codeCopy(reactivation) : undefined);

	let leaving = $state(false);
	let switchingOff = $state(false);
	let reactivating = $state(false);
	let rolesOpen = $state(false);
	let managerOpen = $state(false);
	let overridesOpen = $state(false);
	let transferring = $state(false);
	let editingMobile = $state(false);
	let editingEmployment = $state(false);

	// lane OW: a current member's mobile is set by the Administrator tier (the number customers are assigned by)
	const canSetMobile = $derived(user?.status !== 'left' && may.setMobileIn(scope));

	// the manager on record, named for the manager picker and the transfer's default (the pickers search the
	// directory; nobody reads the whole company)
	const currentManager = $derived(
		user?.reports_to ? manager.data?.get(user.reports_to) : undefined
	);

	// a leaver's reports wait for someone to move them: only a caller who may do it is offered it
	const canMoveReports = $derived(may.update && user?.status === 'left' && reportList.length > 0);

	function facts(member: NonNullable<typeof user>): DescriptionItem[] {
		return [
			{ label: 'Email', value: member.email, span: 2 },
			// Go answers the mobile to a caller who may update users: anyone else reads no line rather than a false "none"
			...(member.mobile || canSetMobile
				? [
						{
							label: 'Mobile',
							value: phoneLabel(member.mobile),
							render: canSetMobile ? mobile : undefined
						}
					]
				: []),
			{ label: 'Designation', value: member.designation },
			{ label: 'Department', value: member.department },
			{
				label: 'Date of joining',
				value: member.joined_on ? formatDate(member.joined_on) : null
			},
			{ label: 'Employment type', value: employmentTypeLabel(member.employment_type) },
			{ label: 'Added', value: member.joined_at ? formatDate(member.joined_at) : null },
			...(member.left_at ? [{ label: 'Left', value: formatDate(member.left_at) }] : []),
			...(member.status_message
				? [{ label: 'Status message', value: member.status_message, span: 2 as const }]
				: [])
		];
	}

	// a leaver's work waits for a team lead to reassign it: the tab is offered to a caller who may hand it over
	// and only while something is left: a handover that finished with nothing behind has nothing to hand over,
	// and one still moving is left to finish (a manual move would race it, LVR-I10)
	const canHandOver = $derived(
		handover !== undefined &&
			may.handover &&
			scope === 'own' &&
			user?.status === 'left' &&
			user.handover?.status !== 'done' &&
			!handoverMoving(user.handover?.status)
	);
	// the tab shown: the hand-over tab goes with its offer (a reactivated member is back on Profile)
	const shownTab = $derived(tab === 'work' && !canHandOver ? 'profile' : tab);

	/** the footer per state; each flag is the caller's permission (and Go's offer for a leaver), the rest is the view model's */
	function footerActions(member: NonNullable<typeof user>) {
		return memberActions(
			member,
			{
				switchOff: may.switchOff,
				markAsLeft: may.deactivate,
				activate: may.activateIn(scope),
				reactivate: canReactivate,
				handOver: canHandOver,
				moveReports: canMoveReports
			},
			scope
		);
	}
	/** the footer is drawn only when it offers something (a caller who may only read gets no empty bar) */
	function hasActions(member: NonNullable<typeof user>): boolean {
		return footerActions(member).length > 0 || (member.status === 'active' && canRecover);
	}

	/** what each action does and how it is drawn: keyed config, no switch on the action */
	const ACTION_VIEW: Record<
		MemberActionKey,
		{ icon?: typeof Inbox; run: () => void; loading?: boolean }
	> = {
		'switch-off': { run: () => (switchingOff = true) },
		activate: {
			icon: UserPlus,
			run: () => void activate(),
			get loading() {
				// busy from the first click: while the chunk loads, then while the call runs
				return activation ? activation.running : pending !== null;
			}
		},
		'mark-as-left': { run: () => (leaving = true) },
		reactivate: { icon: UserPlus, run: () => (reactivating = true) },
		'hand-over': { icon: Inbox, run: () => (tab = 'work') },
		'move-reports': { icon: Users, run: () => (transferring = true) }
	};
</script>

<!-- the Mobile line with its change, for a caller who may set it (a snippet the facts list renders) -->
{#snippet mobile()}
	<span class="flex items-center gap-2">
		<span data-testid="member-mobile">{phoneLabel(user?.mobile) || '—'}</span>
		<Button variant="ghost" size="sm" onclick={() => (editingMobile = true)}>
			<Icon icon={Edit} size="xs" />
			{user?.mobile ? 'Change mobile' : 'Add mobile'}
		</Button>
	</span>
{/snippet}

<QueryState
	query={detail}
	noun="member"
	notFound="This member is no longer available to you."
	skeleton={detailSkeleton}
>
	{#snippet children(member)}
		<DetailPane
			testId="member-detail"
			footer={hasActions(member) ? actions : undefined}
			bind:heading={paneHeading}
		>
			{#snippet leading()}<Avatar initials={initials(displayName(member))} />{/snippet}
			{#snippet title()}{displayName(member)}{/snippet}
			{#snippet meta()}{member.email}{/snippet}
			{#snippet badge()}<StatusPill value={member.status} options={USER_STATUS_OPTIONS} />{/snippet}

			<Tabs.Root bind:value={() => shownTab, (next) => (tab = next as typeof tab)}>
				<Tabs.List>
					<Tabs.Trigger value="profile">Profile</Tabs.Trigger>
					<Tabs.Trigger value="access">Roles & permissions</Tabs.Trigger>
					<Tabs.Trigger value="team">Reports</Tabs.Trigger>
					{#if canHandOver}<Tabs.Trigger value="work">Hand over work</Tabs.Trigger>{/if}
				</Tabs.List>

				<Tabs.Content value="profile">
					<div class="flex flex-col gap-4 pt-4">
						{#if reactivateRefusalLine}
							<p class="text-muted-foreground text-sm" data-testid="reactivate-refusal">
								{reactivateRefusalLine}
							</p>
						{/if}
						<DescriptionList items={facts(member)} />
						{#if may.employment && member.status !== 'left'}
							<Button
								variant="ghost"
								size="sm"
								class="self-start"
								onclick={() => (editingEmployment = true)}
							>
								<Icon icon={Edit} size="xs" /> Edit employment
							</Button>
						{/if}

						{#if may.employment || member.membership_id === session.principal?.membershipId}
							<EmployeeDocumentsPanel member={member.membership_id} />
						{/if}

						{#if member.handover}
							<HandoverTray
								handover={member.handover}
								{nameOf}
								onRetry={may.deactivate && scope === 'own'
									? () => retry.mutate(member.membership_id)
									: undefined}
								retrying={retry.isPending}
							/>
						{/if}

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
										<li>
											<ListRow onclick={() => onOpen(report.membership_id)}>
												{#snippet title()}{displayName(report)}{/snippet}
												{#snippet sub()}{report.designation || report.email}{/snippet}
												{#snippet amount()}<StatusPill
														value={report.status}
														options={USER_STATUS_OPTIONS}
													/>{/snippet}
											</ListRow>
										</li>
									{/each}
								</ul>
							{/if}
						</section>

						<ReportingHistory membershipId={member.membership_id} />
					</div>
				</Tabs.Content>

				{#if canHandOver}
					<Tabs.Content value="work">
						<!-- drawn only while open: the panels read the leaver's leads and tasks, and bits-ui renders every
							 panel's children, so a closed tab would read them on every look at the member -->
						{#if shownTab === 'work'}
							<div class="flex flex-col gap-4 pt-4">
								<p class="text-muted-foreground text-sm">{$_('pages.handover.description')}</p>
								{@render handover?.({
									membershipId: member.membership_id,
									name: displayName(member),
									leads: may.handoverLeads,
									tasks: may.handoverTasks
								})}
							</div>
						{/if}
					</Tabs.Content>
				{/if}
			</Tabs.Root>
		</DetailPane>

		{#snippet actions()}
			{#if member.status === 'active' && canRecover}
				<AccountRecoveryActions
					id={member.membership_id}
					name={displayName(member)}
					email={member.email}
					target={memberRecovery}
				/>
			{/if}
			{#each footerActions(member) as action (action.key)}
				{@const view = ACTION_VIEW[action.key]}
				<Button variant={action.variant} loading={view.loading} onclick={view.run}>
					{#if view.icon}<Icon icon={view.icon} size="sm" />{/if}
					{action.label}
				</Button>
			{/each}
		{/snippet}

		<!-- outside the footer: the member turns active the moment it is read again, and the shown password stays -->
		<LazyComponent
			load={loadResetPasswordDialog}
			when={reactivating}
			onerror={() => (reactivating = false)}
			props={{
				open: reactivating,
				onOpenChange: (o: boolean) => (reactivating = o),
				id,
				name: displayName(member),
				mode: 'reactivate',
				mutation: reactivate
			}}
		/>
		{#if activation && surfaces}
			<surfaces.ActivationResultDialog
				{activation}
				nameOf={() => displayName(member)}
				onCloseAutoFocus={focusOnClose(() => [paneHeading])}
			/>
		{/if}
		<LazyComponent
			load={loadSwitchOffDialog}
			when={switchingOff}
			onerror={() => (switchingOff = false)}
			props={{
				open: switchingOff,
				onOpenChange: (o: boolean) => (switchingOff = o),
				user: member
			}}
		/>
		<LazyComponent
			load={loadMobileDialog}
			when={editingMobile}
			onerror={() => (editingMobile = false)}
			props={{
				open: editingMobile,
				onOpenChange: (o: boolean) => (editingMobile = o),
				member
			}}
		/>
		<LazyComponent
			load={loadEmploymentDialog}
			when={editingEmployment}
			onerror={() => (editingEmployment = false)}
			props={{
				open: editingEmployment,
				onOpenChange: (o: boolean) => (editingEmployment = o),
				member
			}}
		/>
		<MarkAsLeftDialog
			bind:open={leaving}
			user={member}
			{holdings}
			mayReadLeads={may.handoverLeads}
			mayReadTasks={may.handoverTasks}
			onOpenChange={(o) => (leaving = o)}
			onLeft={() => {
				// L8: offered, never required: the departure is done and was not held up by it
				if (may.update && reportList.length > 0) transferring = true;
			}}
		/>
		<TransferReportsDialog
			manager={currentManager}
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
			{currentManager}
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
