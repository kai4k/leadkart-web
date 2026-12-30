<script lang="ts">
	import { Button, Card } from '#lib/components/ui/index.ts';
	import { Pause, Play, Icon } from '#lib/icons/index.ts';
	import { canSuspend, canActivate } from '../view-models';
	import { activateTenantMutation } from '../queries';
	import { offers } from '#lib/api/impersonation-offered-actions.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { isPlatformTenant } from '#lib/features/tenant/index.ts';
	import type { TenantDto } from '../types';

	type Props = {
		tenant: TenantDto;
		onSuspend: (tenant: TenantDto) => void;
	};

	let { tenant, onSuspend }: Props = $props();

	// One Go permission per lifecycle action (suspend, activate).
	const maySuspend = $derived(
		session.can(P.identityTenantsSuspend) &&
			offers(session.capabilities, 'POST /v1/tenants/{tenantId}/suspend')
	);
	const mayActivate = $derived(
		session.can(P.identityTenantsActivate) &&
			offers(session.capabilities, 'POST /v1/tenants/{tenantId}/activate')
	);
	const canManage = $derived(maySuspend || mayActivate);
	/** Platform tenant is immutable — backend rejects lifecycle mutations via
	 *  ensureNotPlatformTenant. Hide the buttons rather than let them 422. */
	const platformTenant = $derived(isPlatformTenant(tenant));

	const activateMutation = activateTenantMutation();

	const isPending = $derived(activateMutation.isPending);

	async function activate() {
		activateMutation.mutate(tenant.id);
	}
</script>

<Card.Root>
	<Card.Header>
		<Card.Title>Lifecycle</Card.Title>
		<Card.Description>
			{canManage
				? 'Suspend or activate this tenant.'
				: "Read-only: you cannot change this tenant's lifecycle."}
		</Card.Description>
	</Card.Header>
	<Card.Content class="cluster">
		{#if platformTenant}
			<p class="caption text-muted-foreground">
				The platform tenant's lifecycle cannot be changed.
			</p>
		{:else}
			{#if maySuspend && canSuspend(tenant)}
				<Button variant="ghost" onclick={() => onSuspend(tenant)} disabled={isPending}>
					<Icon icon={Pause} size="sm" /> Suspend
				</Button>
			{/if}
			{#if mayActivate && canActivate(tenant)}
				<Button variant="ghost" onclick={activate} loading={isPending}>
					<Icon icon={Play} size="sm" /> Activate
				</Button>
			{/if}
		{/if}
	</Card.Content>
</Card.Root>
