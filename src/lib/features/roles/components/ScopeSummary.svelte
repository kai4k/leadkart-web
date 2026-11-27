<script lang="ts">
	/**
	 * What the holders of a role see of leads, quotations, orders and tasks (ADR 0076): one line per family and how
	 * far it reaches, own records, the holder's team, or the whole company, and whether they see the unassigned lead
	 * pool. The permission grid below sets it; this reads it back in plain words, so the tiers are never decoded from
	 * names. A role of LeadKart's own company reaches everything by `platform.tenants.view`, as Go's lead scope says.
	 */
	import { Badge, type BadgeVariant } from '#lib/components/ui/index.ts';
	import { session } from '#lib/features/auth/index.ts';
	import {
		SCOPE_TIER_LABEL,
		scopeSummary,
		seesUnassignedLeads,
		type ScopeReach
	} from '../scope-tiers';

	let { permissions }: { permissions: readonly string[] } = $props();

	// the role is LeadKart's own company's (not a company the operator is inside)
	const ctx = $derived({
		platformCompany: session.capabilities?.is_platform === true && !session.inCompanyScope
	});
	const rows = $derived(scopeSummary(permissions, ctx));
	const unassigned = $derived(seesUnassignedLeads(permissions, ctx));
	/** The wider the reach, the stronger the chip; no access is the quietest. */
	const VARIANT: Record<ScopeReach, BadgeVariant> = {
		none: 'neutral',
		own: 'neutral',
		team: 'info',
		all: 'warning'
	};
</script>

<ul class="m-0 flex list-none flex-col gap-2 p-0" aria-label="Records this role reaches">
	{#each rows as row (row.family)}
		<li class="flex items-center justify-between gap-3">
			<span class="text-sm">{row.label}</span>
			<Badge variant={VARIANT[row.reach]} size="sm">{SCOPE_TIER_LABEL[row.reach]}</Badge>
		</li>
	{/each}
	<li class="flex items-center justify-between gap-3">
		<span class="text-sm">Unassigned leads</span>
		<Badge variant={unassigned ? 'info' : 'neutral'} size="sm">{unassigned ? 'Yes' : 'No'}</Badge>
	</li>
</ul>
