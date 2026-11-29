<script lang="ts">
	/**
	 * One person, in the detail pane (LeadKart staff): who they are, the companies they belong to, and where they
	 * stand globally. The footer carries the global lifecycle: suspend (a reason, audited) or lift, each by the one
	 * Go permission (`platform.users.manage`). A membership opens its company through `createEnterScope`'s one
	 * entry (a reason first, except for the operator's own company).
	 */
	import { createDialogState } from '#lib/hooks/index.ts';
	import {
		Alert,
		Badge,
		Button,
		CopyButton,
		EmptyState,
		Skeleton
	} from '#lib/components/ui/index.ts';
	import { Avatar } from '#lib/components/ui/avatar/index.ts';
	import { IdChip } from '#lib/components/data/index.ts';
	import DetailPane, { detailSkeleton } from '#lib/components/layout/DetailPane.svelte';
	import { initials } from '#lib/utils/person-name.ts';
	import { createEnterScope, EnterScopeDialog } from '#lib/features/operator/scope/index.ts';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import { ArrowRight, Pause, Play, Icon, Building2 } from '#lib/icons/index.ts';
	import { tenantsListQuery } from '../../tenants';
	import {
		personDetailQuery,
		personMembershipsQuery,
		liftGlobalSuspensionMutation
	} from '../queries';
	import {
		personDisplayName,
		personLifecycle,
		personLifecycleKey,
		canGloballySuspend,
		canLiftSuspension
	} from '../view-models';
	import { P, session, userStatus } from '#lib/features/auth/index.ts';
	import type { PersonDto } from '../types';
	import GlobalSuspendDialog from './GlobalSuspendDialog.svelte';

	type Props = { personId: string };
	let { personId }: Props = $props();

	const suspendDialog = createDialogState<PersonDto>();

	const query = personDetailQuery(() => personId);
	// created once, asked only once the person exists (a 404 person has no memberships to fetch)
	const membershipsQuery = personMembershipsQuery(() => (query.data ? personId : ''));
	const tenantsQuery = tenantsListQuery();
	const liftMutation = liftGlobalSuspensionMutation();

	// rebuilt whole when the list changes: a plain Map is enough inside a derived
	const tenantsById = $derived(new Map((tenantsQuery.data?.tenants ?? []).map((t) => [t.id, t])));

	const memberships = $derived(membershipsQuery.data?.memberships ?? []);
	const canManage = $derived(session.can(P.platformUsersManage));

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
			footer={canManage && (canGloballySuspend(p) || canLiftSuspension(p)) ? actions : undefined}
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
				{:else if memberships.length === 0}
					<EmptyState
						icon={Building2}
						title="No memberships"
						description="This person belongs to no company."
					/>
				{:else}
					<ul class="m-0 flex list-none flex-col gap-1 p-0">
						{#each memberships as m (m.membership_id)}
							{@const t = tenantsById.get(m.tenant_id)}
							{@const status = userStatus(m.status)}
							<li class="flex items-center gap-3 py-1">
								<div class="min-w-0 flex-1">
									{#if t}
										<p class="truncate text-sm font-medium">{t.display_name}</p>
									{:else}
										<!-- a company the directory does not list: said, its id kept in a chip, never as a title -->
										<p class="truncate text-sm font-medium">
											Unknown company <IdChip value={m.tenant_id} label="company ID" />
										</p>
									{/if}
									<p class="text-muted-foreground text-meta truncate">
										{[t?.slug, m.designation, m.department].filter(Boolean).join(' · ')}
									</p>
								</div>
								<Badge variant={status.variant} size="sm">{status.label}</Badge>
								{#if t}
									<Button
										variant="ghost"
										size="sm"
										loading={enter.entering?.slug === t.slug}
										focusableWhileLoading
										onclick={() => enter.start(t)}
										aria-label={`Open tenant ${t.display_name}`}
									>
										<Icon icon={ArrowRight} size="sm" />
									</Button>
								{/if}
							</li>
						{/each}
					</ul>
					{#if tenantsQuery.data?.truncated && memberships.some((m) => !tenantsById.has(m.tenant_id))}
						<p class="text-muted-foreground text-meta" role="status">
							Some companies could not be named: the list of companies was cut short.
						</p>
					{/if}
				{/if}
			</section>

			<!-- No activity section: Go has no per-person audit feed yet (only the caller's own and a tenant's). -->
		</DetailPane>

		{#snippet actions()}
			{#if canGloballySuspend(p)}
				<Button variant="ghost" onclick={() => suspendDialog.show(p)}>
					<Icon icon={Pause} size="sm" /> Globally suspend
				</Button>
			{:else}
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
<EnterScopeDialog entry={enter} />
