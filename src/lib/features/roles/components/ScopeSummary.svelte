<script lang="ts">
	/**
	 * What the holders of a role see of leads, quotations, orders and tasks (ADR 0076): one line per family and how
	 * far it reaches, own records, the holder's team, or the whole company. The permission grid below sets it; this
	 * reads it back in plain words, so the tiers are never decoded from names.
	 */
	import { Badge, type BadgeVariant } from '#lib/components/ui/index.ts';
	import { SCOPE_TIER_LABEL, scopeSummary, type ScopeReach } from '../scope-tiers';

	let { permissions }: { permissions: readonly string[] } = $props();

	const rows = $derived(scopeSummary(permissions));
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
</ul>
