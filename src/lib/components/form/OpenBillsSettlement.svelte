<script lang="ts">
	/**
	 * Which of a party's open bills a payment settles, the one editor of both sides (a supplier payment, a customer's
	 * receipt). Every open bill is listed with the amount to put against it; "Settle oldest first" fills them from the
	 * amount, by Go's rule (`oldest-bill-first.ts`), at most 100 at a time. What is not put against a bill stays on account. Until
	 * the bills are read it shows them loading (a failed read says so), never that none is owing, and it reconciles the
	 * lines against the bills only once they are read: against none, a bill being paid would lose its amount. When a
	 * refetch finds a bill gone (settled meanwhile) the amounts typed against the others stay and the person is told.
	 * A line put beyond what its bill owes says so before saving; Go's refusal of a line is the form's, under `name`.
	 */
	import { _ } from 'svelte-i18n';
	import QueryState, { type QueryLike } from '#lib/components/feedback/QueryState.svelte';
	import type { LineColumn } from './index.ts';
	import LineItemsEditor from './LineItemsEditor.svelte';
	import { Button } from '#lib/components/ui/index.ts';
	import { formatDate, formatMoney } from '#lib/utils/format.ts';
	import { lineKey } from '#lib/utils/line-errors.ts';
	import { paiseToRupees, rupeesToPaise } from '#lib/utils/money.ts';
	import {
		MAX_APPLICATIONS,
		settleOldestFirst,
		type OpenBill
	} from '#lib/utils/oldest-bill-first.ts';
	import type { SettlementLine } from '#lib/utils/bill-application-lines.ts';

	type Props = {
		/** the party's open bills, as read */
		owing: QueryLike<OpenBill[]>;
		/** one line per open bill, the rupees put against it (the form's own array) */
		lines: SettlementLine[];
		/** the amount being paid, in paise */
		amountPaise: number;
		/** the form field the lines are: Go's refusal of them is under it */
		name: string;
		errors?: Readonly<Record<string, string | undefined>>;
		/** what is said when no bill is owing */
		emptyText: string;
		/** what the rest is called (default "Kept on account") */
		leftLabel?: string;
		/** what the amount against a bill is called (default "Pay against this bill") */
		amountLabel?: string;
	};
	let {
		owing,
		lines = $bindable(),
		amountPaise,
		name,
		errors = {},
		emptyText,
		leftLabel = 'Kept on account',
		amountLabel = 'Pay against this bill'
	}: Props = $props();

	const bills = $derived(owing.data ?? []);
	const byId = $derived(new Map(bills.map((b) => [b.id, b])));

	let gone = $state(0);
	let capped = $state(false);

	// one line per bill that still owes, keeping what was already typed or pre-filled against it; only once the bills
	// are read, and a bill that left with an amount against it is counted and said
	$effect(() => {
		if (owing.data === undefined) return;
		if (bills.map((b) => b.id).join(',') === lines.map((l) => l.id).join(',')) return;
		const typed = new Map(lines.map((l) => [l.id, l.amount_rupees]));
		const left = lines.filter((l) => l.amount_rupees > 0 && !byId.has(l.id)).length;
		if (left > 0) gone = left;
		lines = bills.map((b) => ({ kind: b.kind, id: b.id, amount_rupees: typed.get(b.id) ?? 0 }));
	});

	const putPaise = $derived(lines.reduce((s, l) => s + rupeesToPaise(l.amount_rupees), 0));
	const leftPaise = $derived(amountPaise - putPaise);
	const beyondOwed = (l: SettlementLine) =>
		rupeesToPaise(l.amount_rupees) > (byId.get(l.id)?.outstanding_paise ?? Infinity);

	// a line put beyond what its bill owes says so on its amount, before saving; Go's own refusal of it is the same line
	const shown = $derived.by(() => {
		const over = lines.flatMap((l, i) =>
			beyondOwed(l) && !errors[lineKey(name, i)]
				? [[lineKey(name, i), $_('form.errors.exceedsOutstanding')]]
				: []
		);
		return over.length > 0 ? { ...errors, ...Object.fromEntries(over) } : errors;
	});

	const columns = $derived<LineColumn<SettlementLine>[]>([
		{ key: 'amount_rupees', label: amountLabel, kind: 'money', optional: true }
	]);

	function settle() {
		const split = settleOldestFirst(Math.max(0, amountPaise), bills);
		const takes = split.takes.slice(0, MAX_APPLICATIONS);
		capped = split.takes.length > MAX_APPLICATIONS;
		const taken = new Map(takes.map((t) => [t.id, t.amount_paise]));
		lines = lines.map((l) => ({ ...l, amount_rupees: paiseToRupees(taken.get(l.id) ?? 0) }));
	}
</script>

<QueryState query={owing} noun="the bills owing" isEmpty={(b) => b.length === 0}>
	{#snippet empty()}
		<p class="text-muted-foreground text-sm">{emptyText}</p>
	{/snippet}
	<div class="stack stack-tight" data-density="compact">
		<div class="flex items-center justify-between gap-2">
			<h3 class="h6">Bills to settle</h3>
			<Button variant="secondary" size="sm" onclick={settle}>Settle oldest first</Button>
		</div>
		{#if gone > 0}
			<p class="text-muted-foreground text-sm" role="status">
				{gone === 1
					? '1 bill was settled meanwhile and is no longer listed.'
					: `${gone} bills were settled meanwhile and are no longer listed.`}
			</p>
		{/if}
		{#if capped}
			<p class="text-muted-foreground text-sm" role="status">
				{$_('purchase.errors.tooManyBills')}
			</p>
		{/if}
		<LineItemsEditor
			bind:lines
			{columns}
			label="Bills to settle"
			{name}
			errors={shown}
			title={(l) => {
				const b = byId.get(l.id);
				return `${b?.number ?? 'Bill'}${b?.reference ? ` · invoice ${b.reference}` : ''}`;
			}}
			sub={(l) => {
				const b = byId.get(l.id);
				return b
					? `Owes ${formatMoney(b.outstanding_paise)} · due ${formatDate(b.due_on)}`
					: undefined;
			}}
			removable={false}
			testId="payment-allocations"
		>
			{#snippet summary()}
				<p class="text-muted-foreground flex justify-between text-sm">
					<span>{leftPaise >= 0 ? leftLabel : 'Beyond the amount'}</span>
					<span class="tabular-nums" data-testid="on-account">
						{formatMoney(Math.abs(leftPaise))}
					</span>
				</p>
			{/snippet}
		</LineItemsEditor>
	</div>
</QueryState>
