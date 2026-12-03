/** A rig for the allocation editor: its inputs are state the test moves, as the sheet's queries and amount field do. */
import { createAllocation } from '#lib/features/payments/allocation.svelte.ts';
import type { AllocationTarget } from '#lib/features/payments/view-models.ts';
import { inRoot } from '../../hooks/root.svelte.ts';

export function allocationRig(
	targets: AllocationTarget[],
	amount: number,
	initial?: Record<string, number>
) {
	let t = $state(targets);
	let a = $state(amount);
	const { value: allocation, dispose } = inRoot(() =>
		createAllocation({ targets: () => t, amount: () => a, initial: () => initial })
	);
	return {
		allocation,
		dispose,
		setTargets: (next: AllocationTarget[]) => (t = next),
		setAmount: (next: number) => (a = next)
	};
}
