<script lang="ts">
	/**
	 * The write-offs of an order's invoice, listed beside its credit notes, and "Write off balance…" for a caller who
	 * may (Go: `orders.write_offs.manage`). A write-off is a settlement voucher (`WO-0001`), never a GST credit note.
	 * The button shows only while something is owed.
	 */
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import ListRow from '#lib/components/data/ListRow.svelte';
	import { Button, Skeleton } from '#lib/components/ui/index.ts';
	import { Icon, Plus } from '#lib/icons/index.ts';
	import { formatDate, formatMoney } from '#lib/utils/format.ts';
	import type { writeOffsQuery } from '../queries';
	import WriteOffSheet from './WriteOffSheet.svelte';

	type Props = {
		orderId: string;
		query: ReturnType<typeof writeOffsQuery>;
		/** what is still owed; undefined while it is not known */
		due: number | undefined;
		canWriteOff: boolean;
	};
	let { orderId, query, due, canWriteOff }: Props = $props();

	let open = $state(false);
</script>

{#snippet rows()}
	<Skeleton class="h-10 w-full rounded-md" />
{/snippet}

{#if canWriteOff && due !== undefined && due > 0}
	<p>
		<Button size="sm" variant="secondary" onclick={() => (open = true)}>
			<Icon icon={Plus} size="xs" /> Write off balance…
		</Button>
	</p>
	<WriteOffSheet {orderId} outstandingPaise={due} bind:open onOpenChange={(o) => (open = o)} />
{/if}
<QueryState {query} noun="write-offs" skeleton={rows}>
	{#snippet children(writeOffs)}
		{#each writeOffs as w (w.id)}
			<ListRow>
				{#snippet title()}Write-off {w.number_display}{/snippet}
				{#snippet sub()}{w.reason} · {formatDate(w.issued_at)}{/snippet}
				{#snippet amount()}{formatMoney(w.amount_paise)}{/snippet}
			</ListRow>
		{/each}
	{/snippet}
</QueryState>
