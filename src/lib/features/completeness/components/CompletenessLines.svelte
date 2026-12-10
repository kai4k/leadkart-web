<script lang="ts">
	/**
	 * CompletenessLines: lines of "Complete your data" (the Home card's few, the page's every one). Each says how many
	 * records miss what and what that blocks, each whole on up to two lines; a gap that stops work carries a "Blocks
	 * work" chip at its end (in words), the rest are quiet. A line opens the list its number counts, when the caller may
	 * open that app; otherwise it is plain.
	 */
	import ListRow from '#lib/components/data/ListRow.svelte';
	import { Badge } from '#lib/components/ui/index.ts';
	import { mayOpen } from '#lib/components/feedback/missing-field-links.ts';
	import { session } from '#lib/features/auth/index.ts';
	import type { CompletenessLine } from '../view-models.ts';

	type Props = { lines: readonly CompletenessLine[]; label: string };
	let { lines, label }: Props = $props();

	const opens = (line: CompletenessLine) =>
		mayOpen(line.place, session.capabilities, session.inTenantContext);
</script>

{#snippet blocksWork()}<Badge variant="warning" size="sm">Blocks work</Badge>{/snippet}

<ul class="m-0 flex list-none flex-col p-0" aria-label={label}>
	{#each lines as line (line.key)}
		<li class="border-border border-b last:border-b-0" data-line={line.key}>
			<ListRow
				href={opens(line) ? line.href : undefined}
				amount={line.blocking ? blocksWork : undefined}
				wrap="all"
			>
				{#snippet title()}{line.text}{/snippet}
				{#snippet sub()}{line.blocks}{/snippet}
			</ListRow>
		</li>
	{/each}
</ul>
