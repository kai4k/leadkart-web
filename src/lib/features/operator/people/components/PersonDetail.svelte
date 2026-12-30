<script lang="ts">
	/**
	 * One person, in the detail pane (LeadKart staff): who they are, the companies they belong to (each row names its company, RW3-1), and where they
	 * stand globally. The footer carries the global lifecycle: suspend (a reason, audited) or lift, each by the one
	 * Go permission (`platform.users.manage`). A membership opens its company through `createEnterScope`'s one
	 * entry (a reason first, except for the operator's own company).
	 */
	import { createDialogState } from '#lib/hooks/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import StepUpField from '#lib/components/form/StepUpField.svelte';
	import {
		Alert,
		Badge,
		StatusPill,
		Button,
		CopyButton,
		EmptyState,
		Skeleton
	} from '#lib/components/ui/index.ts';
	import { Avatar } from '#lib/components/ui/avatar/index.ts';
	import { IdChip } from '#lib/components/data/index.ts';
	import DetailPane, { detailSkeleton } from '#lib/components/layout/DetailPane.svelte';
	import { initials } from '#lib/utils/person-name.ts';
	import { createEnterScope } from '#lib/features/operator/scope/index.ts';
	import { EnterScopeDialog } from '#lib/features/operator/scope/operator-scope-screens.ts';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import ReasonConfirmDialog from '#lib/components/feedback/ReasonConfirmDialog.svelte';
	import { ArrowRight, Pause, Play, RotateCcw, Icon, Building2 } from '#lib/icons/index.ts';
	import {
		personDetailQuery,
		personMembershipsQuery,
		personRecovery,
		liftGlobalSuspensionMutation,
		resetPersonMfaMutation
	} from '../queries';
	import { AccountRecoveryActions } from '#lib/features/account-recovery/index.ts';
	import {
		personDisplayName,
		personLifecycle,
		personLifecycleKey,
		canGloballySuspend,
		canLiftSuspension,
		resetCompanies,
		isStaffPerson
	} from '../view-models';
	import { createStepUp, P, session, USER_STATUS_OPTIONS } from '#lib/features/auth/index.ts';
	import type { PersonDto } from '../types';
	import GlobalSuspendDialog from './GlobalSuspendDialog.svelte';

	type Props = { personId: string };
	let { personId }: Props = $props();

	const suspendDialog = createDialogState<PersonDto>();
	const mfaDialog = createDialogState<PersonDto>();
	const mfaReset = resetPersonMfaMutation();
	// Go asks the operator's own code first when their step-up window has lapsed (`step_up_required`)
	const stepUp = createStepUp();
	useResetOnChange(() => mfaDialog.open, stepUp);

	const query = personDetailQuery(() => personId);
	// created once, asked only once the person exists (a 404 person has no memberships to fetch)
	const membershipsQuery = personMembershipsQuery(() => (query.data ? personId : ''));
	const liftMutation = liftGlobalSuspensionMutation();

	const memberships = $derived(membershipsQuery.data?.memberships ?? []);
	// the reset lists the companies it reaches: held until they are known (pending or failed: none to tick, never "all")
	const resetList = $derived(membershipsQuery.isSuccess ? resetCompanies(memberships) : []);
	const canManage = $derived(session.can(P.platformUsersManage));

	// LeadKart staff's credential actions (ADR 0078): platform.users.manage, never one's own person, and a person who can
	// sign in (Go says the rest: a staff member's sign-in is a super user's only, `insufficient_rank`)
	const canRecover = (p: PersonDto): boolean =>
		canManage &&
		p.is_active &&
		p.id !== session.principal?.personId &&
		session.capabilities?.impersonation === undefined;

	// another staff member's factor is a super user's only; until the companies say who is staff, only a super user is offered it
	const mayTouchFactor = $derived(
		session.capabilities?.is_super_user === true ||
			(membershipsQuery.isSuccess && !isStaffPerson(memberships, session.principal?.tenantId))
	);

	// a staff member who lost their phone: the same right, never one's own, and only when there is a factor to reset
	const canResetMfa = (p: PersonDto): boolean =>
		canManage &&
		mayTouchFactor &&
		p.mfa_enrolled &&
		p.id !== session.principal?.personId &&
		session.capabilities?.impersonation === undefined;

	/**
	 * Open a company the person belongs to: the one entry (ADR 0076 P3: a reason first, except for the operator's
	 * own company). The slug and the reason go to the scope POST, never into the URL bar.
	 */
	const enter = createEnterScope();
</script>

<QueryState
	{query}
	noun="person"
	notFound="This person is no longer available to you."
	skeleton={detailSkeleton}
>
	{#snippet children(p)}
		{@const lifecycle = personLifecycle(personLifecycleKey(p))}
		<DetailPane
			testId="person-detail"
			footer={canManage &&
			(canGloballySuspend(p) || canLiftSuspension(p) || canRecover(p) || canResetMfa(p))
				? actions
				: undefined}
		>
			{#snippet leading()}<Avatar initials={initials(personDisplayName(p))} />{/snippet}
			{#snippet title()}{personDisplayName(p)}{/snippet}
			{#snippet meta()}
				<p class="truncate">{p.email}</p>
				<p class="text-subtle-foreground">
					<IdChip value={p.id} label="person ID" short={false} />
				</p>
			{/snippet}
			{#snippet badge()}
				<CopyButton value={p.email} label="Copy email" />
				<Badge variant={lifecycle.variant}>{lifecycle.label}</Badge>
			{/snippet}

			{#if p.is_globally_suspended && p.global_suspension_reason}
				<Alert variant="destructive">
					<strong>Suspension reason:</strong>
					{p.global_suspension_reason}
				</Alert>
			{/if}

			<section aria-labelledby="memberships-heading" class="flex flex-col gap-2">
				<h3 id="memberships-heading" class="h6">Companies</h3>
				{#if membershipsQuery.isPending}
					<Skeleton class="h-12 w-full rounded-md" />
				{:else if membershipsQuery.isError}
					<EmptyState
						icon={Building2}
						title="Companies not loaded"
						description="Their companies could not be loaded, so the password reset is held. Try again later."
					/>
				{:else if memberships.length === 0}
					<EmptyState
						icon={Building2}
						title="No memberships"
						description="This person belongs to no company."
					/>
				{:else}
					<ul class="m-0 flex list-none flex-col gap-1 p-0">
						{#each memberships as m (m.membership_id)}
							{@const name = m.tenant_display_name}
							{@const slug = m.tenant_slug}
							<li class="flex items-center gap-3 py-1">
								<div class="min-w-0 flex-1">
									{#if name}
										<p class="truncate text-sm font-medium">{name}</p>
									{:else}
										<!-- a company Go does not name: said, its id kept in a chip, never as a title -->
										<p class="truncate text-sm font-medium">
											Unknown company <IdChip value={m.tenant_id} label="company ID" />
										</p>
									{/if}
									<p class="text-muted-foreground text-meta truncate">
										{[slug, m.designation, m.department].filter(Boolean).join(' · ')}
									</p>
								</div>
								<StatusPill value={m.status} options={USER_STATUS_OPTIONS} />
								{#if name && slug}
									<Button
										variant="ghost"
										size="sm"
										loading={enter.entering?.slug === slug}
										focusableWhileLoading
										onclick={() => enter.start({ slug, display_name: name })}
										aria-label={`Open tenant ${name}`}
									>
										<Icon icon={ArrowRight} size="sm" />
									</Button>
								{/if}
							</li>
						{/each}
					</ul>
				{/if}
			</section>

			<!-- No activity section: Go has no per-person audit feed yet (only the caller's own and a tenant's). -->
		</DetailPane>

		{#snippet actions()}
			{#if canRecover(p)}
				<AccountRecoveryActions
					id={p.id}
					name={personDisplayName(p)}
					email={p.email}
					companies={resetList}
					canReset={resetList.length > 0}
					target={personRecovery}
				/>
			{/if}
			{#if canResetMfa(p)}
				<Button variant="ghost" onclick={() => mfaDialog.show(p)}>
					<Icon icon={RotateCcw} size="sm" /> Reset two-step sign-in
				</Button>
			{/if}
			{#if canGloballySuspend(p)}
				<Button variant="ghost" onclick={() => suspendDialog.show(p)}>
					<Icon icon={Pause} size="sm" /> Globally suspend
				</Button>
			{:else if canLiftSuspension(p)}
				<Button loading={liftMutation.isPending} onclick={() => liftMutation.mutate(p.id)}>
					<Icon icon={Play} size="sm" /> Lift suspension
				</Button>
			{/if}
		{/snippet}
	{/snippet}
</QueryState>

<GlobalSuspendDialog
	bind:open={suspendDialog.open}
	person={suspendDialog.target}
	onOpenChange={suspendDialog.onOpenChange}
/>
<ReasonConfirmDialog
	bind:open={mfaDialog.open}
	onOpenChange={mfaDialog.onOpenChange}
	title="Reset two-step sign-in"
	description={`${mfaDialog.target ? personDisplayName(mfaDialog.target) : 'This person'} signs in with their password and sets up an authenticator again.`}
	confirmLabel="Reset two-step sign-in"
	variant="danger"
	reasonMaxLength={500}
	messages={{
		failed: 'Two-step sign-in was not reset. Try again.',
		forbidden: "You cannot reset this person's two-step sign-in.",
		notFound: 'This person is no longer available to you.',
		conflict: 'This person has no two-step sign-in to reset.'
	}}
	says={stepUp.says}
	onConfirm={async (reason) => {
		const person = mfaDialog.target;
		if (!person) return;
		await stepUp.watch(async () => {
			if (stepUp.needed) await stepUp.submit(stepUp.code);
			await mfaReset.mutateAsync({ id: person.id, reason });
		});
	}}
>
	{#snippet extra()}
		<StepUpField {stepUp} />
	{/snippet}
</ReasonConfirmDialog>
<EnterScopeDialog entry={enter} />
