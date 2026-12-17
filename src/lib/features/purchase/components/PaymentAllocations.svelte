<script lang="ts">
	/**
	 * Which of a supplier's bills a payment settles. Every bill still owing is listed with the amount to put against it;
	 * "Settle oldest first" fills them in due-date order from the amount being paid. Anything not put against a bill waits
	 * on account, for later. Until the bills are read it shows them loading (a failed read says so),
	 * never that none is owing. The lines are the form's `allocations` field: Go's refusal of them (a code; it names no
	 * line) is said under the bills, or, for a bill paid beyond what it owes, on that bill's amount alone.
	 */
	import { _ } from 'svelte-i18n';
	import { QueryState, type QueryLike } from '#lib/components/feedback/index.ts';
	import type { LineColumn } from '#lib/components/form/index.ts';
	import LineItemsEditor from '#lib/components/form/LineItemsEditor.svelte';
	import { Button } from '#lib/components/ui/index.ts';
	import { formatDate, formatMoney } from '#lib/utils/format.ts';
	import { paiseToRupees, rupeesToPaise } from '#lib/utils/money.ts';
	import type { PayableRow, PaymentForm } from '../schemas';
	import { allocateOldestFirst } from '../view-models';
	import { lineKey } from '#lib/utils/line-errors.ts';

	type Allocation = PaymentForm['allocations'][number];
	type Props = {
		/** the supplier's bills still owing, as read */
		owing: QueryLike<PayableRow[]>;
		allocations: Allocation[];
		/** the amount being paid, in rupees */
		amountRupees: number;
		/** the form's errors (its refusal of the bills is under `allocations`) */
		errors?: Readonly<Record<string, string | undefined>>;
	};
	let { owing, allocations = $bindable(), amountRupees, errors = {} }: Props = $props();

	const bills = $derived(owing.data ?? []);

	// one line per bill that still owes, keeping what was already typed or pre-filled against it; only once the bills
	// are read: reconciled against none, a bill being paid would lose its amount and the money would go on account
	$effect(() => {
		if (owing.data === undefined) return;
		const ids = bills.map((b) => b.id).join(',');
		if (ids === allocations.map((a) => a.bill_id).join(',')) return;
		const typed = new Map(allocations.map((a) => [a.bill_id, a.amount_rupees]));
		allocations = bills.map((b) => ({
			bill_id: b.id,
			kind: b.kind === 'opening_bill' ? 'opening' : 'bill',
			amount_rupees: typed.get(b.id) ?? 0
		}));
	});

	const byId = $derived(new Map(bills.map((b) => [b.id, b])));
	const allocatedPaise = $derived(
		allocations.reduce((s, a) => s + rupeesToPaise(a.amount_rupees), 0)
	);
	const onAccount = $derived(rupeesToPaise(amountRupees) - allocatedPaise);
	const beyondOwed = (a: Allocation) =>
		rupeesToPaise(a.amount_rupees) > (byId.get(a.bill_id)?.outstanding_paise ?? Infinity);

	// Go refuses the bills with a code and names no line (`exceeds_outstanding`): the line put beyond what its bill owes
	// is the one that says so, as a line's error (`line-errors.ts`), so the sentence is not said under the bills again
	const shown = $derived.by(() => {
		const refusal = errors.allocations;
		if (refusal !== $_('form.errors.exceedsOutstanding')) return errors;
		const lines = allocations.flatMap((a, i) =>
			beyondOwed(a) ? [[lineKey('allocations', i), refusal]] : []
		);
		return { ...errors, ...Object.fromEntries(lines) };
	});

	const COLUMNS: LineColumn<Allocation>[] = [
		{ key: 'amount_rupees', label: 'Pay against this bill', kind: 'money', optional: true }
	];

	function settle() {
		const split = allocateOldestFirst(rupeesToPaise(amountRupees), bills);
		allocations = allocations.map((a) => ({
			...a,
			amount_rupees: paiseToRupees(split.get(a.bill_id) ?? 0)
		}));
	}
</script>

<QueryState query={owing} noun="the bills owing" isEmpty={(b) => b.length === 0}>
	{#snippet empty()}
		<p class="text-muted-foreground text-sm">
			No bill is owing to this supplier. The payment will wait on account.
		</p>
	{/snippet}
	<div class="stack stack-tight">
		<div class="flex items-center justify-between gap-2">
			<h3 class="h6">Bills to settle</h3>
			<Button variant="secondary" size="sm" onclick={settle}>Settle oldest first</Button>
		</div>
		<LineItemsEditor
			bind:lines={allocations}
			columns={COLUMNS}
			label="Bills to settle"
			name="allocations"
			errors={shown}
			title={(a) =>
				`${byId.get(a.bill_id)?.number ?? 'Bill'} · invoice ${byId.get(a.bill_id)?.invoice_no ?? ''}`}
			sub={(a) => {
				const b = byId.get(a.bill_id);
				return b
					? `Owes ${formatMoney(b.outstanding_paise)} · due ${formatDate(b.due_on)}`
					: undefined;
			}}
			removable={false}
			testId="payment-allocations"
		>
			{#snippet summary()}
				<p class="text-muted-foreground flex justify-between text-sm">
					<span>{onAccount >= 0 ? 'Kept on account' : 'Allocated beyond the amount'}</span>
					<span class="tabular-nums" data-testid="on-account">
						{formatMoney(Math.abs(onAccount))}
					</span>
				</p>
			{/snippet}
		</LineItemsEditor>
	</div>
</QueryState>
