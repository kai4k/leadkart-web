<script lang="ts">
	/**
	 * One company, in the detail pane (LeadKart staff): who it is and where it stands. The footer carries the
	 * entry: "Open company" is the one primary (the reason it asks for is `createEnterScope`'s); "Manage
	 * lifecycle" opens the company's settings, where suspend and activate act inside the scope (Go asks the
	 * reason there too, and the BFF sends it only from the scope cookie). LeadKart's own company is never
	 * impersonated and its lifecycle is locked.
	 */
	import ActionFooter from '#lib/components/form/ActionFooter.svelte';
	import {
		Badge,
		Button,
		DescriptionList,
		type DescriptionItem
	} from '#lib/components/ui/index.ts';
	import { Eye, Icon, Settings } from '#lib/icons/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { isPlatformTenant, tenantStatus } from '#lib/features/tenant/index.ts';
	import type { EnterScope } from '#lib/features/operator/scope/index.ts';
	import { impersonation } from '../../impersonation';
	import type { TenantDto } from '../types';
	import { canActivate, canSuspend } from '../view-models';
	import { formatDate } from '#lib/utils/format.ts';

	type Props = { company: TenantDto; enter: EnterScope; onImpersonate: () => void };
	let { company, enter, onImpersonate }: Props = $props();

	const status = $derived(tenantStatus(company.status));
	const platform = $derived(isPlatformTenant(company));
	// one Go permission per lifecycle action (suspend, activate)
	const mayChange = $derived(
		(session.can(P.identityTenantsSuspend) && canSuspend(company)) ||
			(session.can(P.identityTenantsActivate) && canActivate(company))
	);
	const canImpersonate = $derived(session.can(P.platformImpersonationManage) && !platform);
	const opening = $derived(enter.entering?.slug === company.slug);

	const facts = $derived<DescriptionItem[]>([
		{ label: 'Legal name', value: company.legal_name, span: 2 },
		{ label: 'Slug', value: company.slug, mono: true },
		{ label: 'Registered', value: formatDate(company.created_at) },
		...(company.activated_at
			? [{ label: 'Activated', value: formatDate(company.activated_at) }]
			: []),
		...(company.suspended_at
			? [{ label: 'Suspended', value: formatDate(company.suspended_at) }]
			: []),
		{ label: 'GSTIN', value: company.gst_number, mono: true },
		{ label: 'PAN', value: company.pan_number, mono: true },
		{ label: 'Drug licence', value: company.drug_licence_number, mono: true }
	]);
</script>

<div class="flex min-h-full flex-col" data-testid="company-detail">
	<div class="flex flex-1 flex-col gap-4 p-4">
		<header class="flex items-start gap-3">
			<div class="min-w-0 flex-1">
				<h2 class="h5 truncate">{company.display_name}</h2>
				<p class="text-muted-foreground text-meta truncate">{company.legal_name}</p>
			</div>
			{#if platform}<Badge variant="brand">Platform</Badge>{/if}
			<Badge variant={status.variant}>{status.label}</Badge>
		</header>
		<DescriptionList items={facts} />
	</div>

	<div class="bg-card border-border sticky bottom-0 border-t px-4 py-3">
		<ActionFooter align="between" stack="none">
			<span class="flex flex-wrap gap-2">
				{#if mayChange && !platform}
					<Button variant="ghost" onclick={() => enter.start(company, 'operator/scope/settings')}>
						<Icon icon={Settings} size="sm" /> Manage lifecycle
					</Button>
				{/if}
				{#if canImpersonate}
					<Button
						variant="ghost"
						disabled={impersonation.active !== null || impersonation.status === 'mutating'}
						onclick={onImpersonate}
					>
						<Icon icon={Eye} size="sm" /> Impersonate
					</Button>
				{/if}
			</span>
			<Button loading={opening} onclick={() => enter.start(company)}>Open company</Button>
		</ActionFooter>
	</div>
</div>
