<script lang="ts">
	/**
	 * One person, in the detail pane (LeadKart staff): who they are, the companies they belong to, and where they
	 * stand globally. The footer carries the global lifecycle: suspend (a reason, audited) or lift, each by the one
	 * Go permission (`platform.users.manage`). A membership opens its company through `createEnterScope`'s one
	 * entry (a reason first, except for the operator's own company).
	 */
	import { createDialogState } from '#lib/hooks/index.ts';
	import { SvelteMap } from 'svelte/reactivity';
	import {
		Alert,
		Badge,
		Button,
		CopyButton,
		EmptyState,
		Skeleton
	} from '#lib/components/ui/index.ts';
	import { IdChip, IdentityCell } from '#lib/components/data/index.ts';
	import ActionFooter from '#lib/components/form/ActionFooter.svelte';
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

	type TenantSummary = { slug: string; display_name: string };
	const tenantsById = $derived.by(() => {
		const map = new SvelteMap<string, TenantSummary>();
		for (const t of tenantsQuery.data?.tenants ?? []) {
			map.set(t.id, { slug: t.slug, display_name: t.display_name });
		}
		return map;
	});

	const memberships = $derived(membershipsQuery.data?.memberships ?? []);
	const canManage = $derived(session.can(P.platformUsersManage));

	/**
	 * Open a company the person belongs to: the one entry (ADR 0076 P3: a reason first, except for the operator's
	 * own company). The slug and the reason go to the scope POST, never into the URL bar.
	 */
	const enter = createEnterScope();
</script>

<QueryState {query} noun="person" notFound="No person with that ID, or you don't have access.">
	{#snippet skeleton()}
		<div class="flex flex-col gap-3 p-4">
			<Skeleton class="h-12 w-1/2" />
			<Skeleton class="h-24 w-full rounded-md" />
		</div>
	{/snippet}
	{#snippet children(p)}
		{@const badge = personLifecycle(personLifecycleKey(p))}
		<div class="flex min-h-full flex-col" data-testid="person-detail">
			<div class="flex flex-1 flex-col gap-4 p-4">
				<header class="flex items-start gap-3">
					<div class="min-w-0 flex-1">
						<IdentityCell name={personDisplayName(p)} subtitle={p.email} />
						<p class="text-subtle-foreground text-meta mt-1">
							<IdChip value={p.id} label="person ID" short={false} />
						</p>
					</div>
					<CopyButton value={p.email} label="Copy email" />
					<Badge variant={badge.variant}>{badge.label}</Badge>
				</header>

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
										<p class="truncate text-sm font-medium">{t?.display_name ?? m.tenant_id}</p>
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
					{/if}
				</section>

				<!-- No activity section: Go has no per-person audit feed yet (only the caller's own and a tenant's). -->
			</div>

			{#if canManage && (canGloballySuspend(p) || canLiftSuspension(p))}
				<div class="bg-card border-border sticky bottom-0 border-t px-4 py-3">
					<ActionFooter align="end" stack="none">
						{#if canGloballySuspend(p)}
							<Button variant="ghost" onclick={() => suspendDialog.show(p)}>
								<Icon icon={Pause} size="sm" /> Globally suspend
							</Button>
						{:else}
							<Button loading={liftMutation.isPending} onclick={() => liftMutation.mutate(p.id)}>
								<Icon icon={Play} size="sm" /> Lift suspension
							</Button>
						{/if}
					</ActionFooter>
				</div>
			{/if}
		</div>
	{/snippet}
</QueryState>

<GlobalSuspendDialog
	bind:open={suspendDialog.open}
	person={suspendDialog.target}
	onOpenChange={suspendDialog.onOpenChange}
/>
<EnterScopeDialog entry={enter} />
