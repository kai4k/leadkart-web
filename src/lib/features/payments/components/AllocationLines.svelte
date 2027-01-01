<script lang="ts">
	/**
	 * "What it pays": one amount field per thing a cheque can pay (an invoice, or an order's token), seeded by the
	 * allocation editor and editable by hand. Shared by logging a cheque and by changing what a logged one pays. What is
	 * not allocated stays on the cheque.
	 */
	import { _ } from 'svelte-i18n';
	import { NumberInput } from '#lib/components/form/index.ts';
	import { Alert } from '#lib/components/ui/index.ts';
	import { QueryState, type QueryLike } from '#lib/components/feedback/index.ts';
	import { formatMoney } from '#lib/utils/format.ts';
	import { paiseToRupees, rupeesToPaise } from '#lib/utils/money.ts';
	import type { Allocation } from '../allocation.svelte.ts';

	type Props = {
		allocation: Allocation;
		/** What the lines can share: the cheque's amount, or what is left of a cleared one. */
		total_paise: number;
		/** The reads the lines are made from (`readsOf`). */
		read: QueryLike<true>;
		/** Said when nothing can be paid. */
		nothing?: string;
		/** The form's errors by field name: a line's is `allocation-<order id>`. */
		errors?: Record<string, string | undefined>;
	};
	let {
		allocation,
		total_paise,
		read,
		nothing = 'Nothing is owed and no order waits for its advance. The cheque is kept unallocated.',
		errors
	}: Props = $props();
</script>

<section class="stack stack-tight" aria-label="What this cheque pays" data-testid="allocations">
	<h3 class="h6">What it pays</h3>
	<!-- the form's refusal when it is submitted before the reads are in -->
	<input type="hidden" name="allocations" />
	{#if errors?.allocations}
		<Alert variant="destructive">{$_(errors.allocations)}</Alert>
	{/if}
	<QueryState query={read} noun="what this customer owes">
		{#snippet skeleton()}
			<p class="text-muted-foreground text-sm">Reading what this customer owes...</p>
		{/snippet}
		{#snippet children()}
			{#if allocation.lines.length === 0}
				<p class="text-muted-foreground text-sm">{nothing}</p>
			{:else}
				<p class="text-muted-foreground text-meta">
					Oldest first. Change a line to split it differently.
				</p>
				{#each allocation.lines as l (l.order_id)}
					<NumberInput
						label={`${l.label} (owes ${formatMoney(l.owed_paise)})`}
						name={`allocation-${l.order_id}`}
						prefix="₹"
						min={0}
						max={paiseToRupees(l.owed_paise)}
						precision={2}
						error={errors?.[`allocation-${l.order_id}`]}
						bind:value={
							() => (l.amount_paise ? paiseToRupees(l.amount_paise) : null),
							(v) => allocation.edit(l, v === null ? 0 : rupeesToPaise(v))
						}
					/>
				{/each}
				<p class="text-meta" data-testid="allocation-total">
					{formatMoney(allocation.allocated)} of {formatMoney(total_paise)} allocated{total_paise >
					allocation.allocated
						? `, ${formatMoney(total_paise - allocation.allocated)} stays on the cheque`
						: ''}.
				</p>
				{#if allocation.over}
					<Alert variant="destructive">The lines add up to more than the cheque.</Alert>
				{/if}
			{/if}
		{/snippet}
	</QueryState>
</section>
