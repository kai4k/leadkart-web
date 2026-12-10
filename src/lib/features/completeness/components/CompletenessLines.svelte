<script lang="ts">
	/**
	 * CompletenessLines: lines of "Complete your data" (the Home card's few, the page's every one). Each says how many
	 * records miss what and what that blocks; a gap that stops work carries a "Blocks work" chip (in words), the rest are
	 * quiet. A line opens the list its number counts, when the caller may open that app; otherwise it is plain.
	 */
	import ListRow from '#lib/components/data/ListRow.svelte';
	import { Badge } from '#lib/components/ui/index.ts';
	import { visibleApps } from '#lib/config/nav.ts';
	import { session } from '#lib/features/auth/index.ts';
	import type { CompletenessLine } from '../view-models.ts';

	type Props = { lines: readonly CompletenessLine[]; label: string };
	let { lines, label }: Props = $props();

	const open = $derived(
		new Set(visibleApps(session.capabilities, session.inTenantContext).map((a) => a.key))
	);
</script>

<ul class="m-0 flex list-none flex-col p-0" aria-label={label}>
	{#each lines as line (line.key)}
		<li class="border-border border-b last:border-b-0" data-line={line.key}>
			<ListRow href={open.has(line.app) ? line.href : undefined} wrap>
				{#snippet title()}{line.text}{/snippet}
				{#snippet sub()}
					{#if line.blocking}<Badge
							variant="warning"
							size="sm"
							class="me-1.5 py-0 align-middle leading-none"
						>
							Blocks work
						</Badge>{/if}{line.blocks}
				{/snippet}
			</ListRow>
		</li>
	{/each}
</ul>
