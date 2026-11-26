<script lang="ts">
	/**
	 * The scope tier a permission name stands for (ADR 0076), as a chip beside the name: own records, the holder's
	 * team, or the whole company. Nothing for a name that is not a scoped read. The wider the reach, the stronger the chip.
	 */
	import { Badge, type BadgeVariant } from '#lib/components/ui/index.ts';
	import { SCOPE_TIER_LABEL, scopeTierOf, type ScopeTier } from '../scope-tiers';

	let { name }: { name: string } = $props();

	const VARIANT: Record<ScopeTier, BadgeVariant> = { own: 'neutral', team: 'info', all: 'warning' };
	const scoped = $derived(scopeTierOf(name));
</script>

{#if scoped}
	<span data-scope-tier={scoped.tier}>
		<Badge variant={VARIANT[scoped.tier]} size="sm">{SCOPE_TIER_LABEL[scoped.tier]}</Badge>
	</span>
{/if}
