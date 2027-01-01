/**
 * The allocation editor's state: one line per thing the cheque can pay, each its own `$state` object that the form's
 * inputs bind to. The lines are seeded once, in the order the targets come, when the customer's targets or the cheque's amount
 * change; a line the person types into is theirs from then on, and what they type never rebuilds the list, so the
 * focus and the caret stay where they are. A refetch of what the customer owes with the same orders only updates
 * what each owes.
 */
import { untrack } from 'svelte';
import type { QueryLike } from '#lib/components/feedback/index.ts';
import { fillInOrder } from '#lib/utils/oldest-bill-first.ts';
import type { AllocationLine, AllocationTarget } from './view-models';

export interface Allocation {
	readonly lines: AllocationLine[];
	/** The paise the lines put on orders. */
	readonly allocated: number;
	/** The lines add up to more than the cheque. */
	readonly over: boolean;
	/** The person's own amount on one line (paise): the split stays theirs until the customer changes. */
	edit(line: AllocationLine, paise: number): void;
	reset(): void;
}

export function createAllocation(o: {
	targets: () => AllocationTarget[];
	amount: () => number;
	/** What each order already has (paise), when an existing cheque is being changed: it seeds the lines instead of FIFO. */
	initial?: () => Record<string, number> | undefined;
}): Allocation {
	let lines = $state<AllocationLine[]>([]);
	let edited = false;

	const seed = (targets: readonly AllocationTarget[], amount: number) => {
		const have = o.initial?.();
		// the cheque's own order, then due dates, then tokens: the order the targets come in (`allocationTargets`)
		const auto = have
			? []
			: fillInOrder(
					amount,
					targets.map((t) => ({ id: t.order_id, outstanding_paise: t.owed_paise }))
				).takes;
		return targets.map((t) => ({
			...t,
			amount_paise: have
				? (have[t.order_id] ?? 0)
				: (auto.find((a) => a.id === t.order_id)?.amount_paise ?? 0)
		}));
	};

	$effect.pre(() => {
		const targets = o.targets();
		const amount = o.amount();
		untrack(() => {
			const same =
				targets.length === lines.length &&
				targets.every((t, i) => t.order_id === lines[i].order_id);
			if (!same) {
				edited = false;
				lines = seed(targets, amount);
				return;
			}
			targets.forEach((t, i) => (lines[i].owed_paise = t.owed_paise));
			if (!edited) {
				const next = seed(targets, amount);
				next.forEach((n, i) => (lines[i].amount_paise = n.amount_paise));
			}
		});
	});

	const allocated = $derived(lines.reduce((sum, l) => sum + l.amount_paise, 0));
	return {
		get lines() {
			return lines;
		},
		get allocated() {
			return allocated;
		},
		get over() {
			return allocated > o.amount();
		},
		edit(line, paise) {
			line.amount_paise = paise;
			edited = true;
		},
		reset() {
			edited = false;
			lines = [];
		}
	};
}

/** Several reads as one: pending or failed when any of them is, so a failed read is never taken for an empty one. */
export function readsOf(...queries: QueryLike<unknown>[]): QueryLike<true> {
	return {
		get isPending() {
			return queries.some((q) => q.isPending);
		},
		get isError() {
			return queries.some((q) => q.isError);
		},
		get error() {
			return queries.find((q) => q.isError)?.error ?? null;
		},
		get data() {
			return queries.every((q) => q.data !== undefined) ? true : undefined;
		},
		get isFetching() {
			return queries.some((q) => q.isFetching);
		},
		refetch: () => queries.forEach((q) => q.refetch?.())
	};
}
