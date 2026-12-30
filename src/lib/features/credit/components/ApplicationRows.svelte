<script lang="ts">
	/**
	 * The lines of a credit's applications: the other document (a link), the amount, the day and who did it. An undone
	 * one is struck through with its day and reason and offers nothing; a live one offers "Undo" to whoever may.
	 */
	import { Button } from '#lib/components/ui/index.ts';
	import { formatDate, formatMoney } from '#lib/utils/format.ts';
	import { documentHref } from '../links';
	import type { CreditSide } from '../credit-sides';
	import type { ApplicationRow, DocumentRef, Shows } from '../view-models';

	type Props = {
		side: CreditSide;
		rows: readonly ApplicationRow[];
		/** which end of each line a list shows: the other end of a source's or a target's, or both */
		shows: Shows;
		canUndo: boolean;
		onUndo: (row: ApplicationRow) => void;
	};
	let { side, rows, shows, canUndo, onUndo }: Props = $props();

	const ends = (row: ApplicationRow): DocumentRef[] =>
		shows === 'source'
			? [row.source]
			: shows === 'target'
				? [row.target]
				: [row.source, row.target];
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- documentHref returns a resolved path -->
<ul class="m-0 flex list-none flex-col p-0">
	{#each rows as row (row.id)}
		<li
			class="border-border border-b py-2 text-sm last:border-b-0"
			data-testid="credit-application"
		>
			<div class="flex items-baseline justify-between gap-3">
				<span class={['min-w-0 truncate', row.undone && 'line-through']}>
					{#each ends(row) as end, i (end.kind + end.id)}
						{@const href = documentHref(side, end.kind, end.id)}
						{#if i > 0}<span class="text-muted-foreground"> → </span>{/if}
						{#if href}<Button variant="link" size="sm" {href}>
								{end.label}
							</Button>{:else}{end.label}{/if}
					{/each}
				</span>
				<span class={['shrink-0 tabular-nums', row.undone && 'line-through']}>
					{formatMoney(row.amountPaise)}
				</span>
			</div>
			<div class="text-muted-foreground text-meta flex items-center justify-between gap-3">
				<span>{formatDate(row.appliedOn)} · {row.by}</span>
				{#if !row.undone && canUndo}
					<Button variant="ghost" size="sm" onclick={() => onUndo(row)}>Undo</Button>
				{/if}
			</div>
			{#if row.undone}
				<p class="text-muted-foreground text-meta">
					Undone {formatDate(row.undone.on)}{row.undone.reason ? `: ${row.undone.reason}` : ''}
				</p>
			{/if}
		</li>
	{/each}
</ul>
<!-- eslint-enable svelte/no-navigation-without-resolve -->
