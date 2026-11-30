import { flushSync } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import type { AllocationTarget } from '#lib/features/payments/view-models.ts';
import { allocationRig } from './allocation-state.svelte.ts';

const target = (order_id: string, owed_paise: number): AllocationTarget => ({
	order_id,
	label: `Invoice ${order_id}`,
	owed_paise,
	kind: 'invoice'
});

const rigs: Array<() => void> = [];
function rig(targets: AllocationTarget[], amount: number, initial?: Record<string, number>) {
	const r = allocationRig(targets, amount, initial);
	rigs.push(r.dispose);
	flushSync();
	return r;
}
afterEach(() => {
	for (const dispose of rigs.splice(0)) dispose();
});

describe('the allocation editor (RCV-I19: typing never rebuilds the lines)', () => {
	it('seeds the lines first in first out and follows the cheque amount while the person has not edited', () => {
		const r = rig([target('o1', 60_000), target('o2', 50_000)], 80_000);
		expect(r.allocation.lines.map((l) => l.amount_paise)).toEqual([60_000, 20_000]);
		r.setAmount(100_000);
		flushSync();
		expect(r.allocation.lines.map((l) => l.amount_paise)).toEqual([60_000, 40_000]);
	});

	it('an edit changes only its own line, keeps the same objects, and stops the automatic split', () => {
		const r = rig([target('o1', 60_000), target('o2', 50_000)], 80_000);
		const [first, second] = r.allocation.lines;
		r.allocation.edit(second, 5_000);
		flushSync();
		expect(r.allocation.lines[0]).toBe(first);
		expect(r.allocation.lines[1]).toBe(second);
		expect(r.allocation.lines.map((l) => l.amount_paise)).toEqual([60_000, 5_000]);
		r.setAmount(10_000);
		flushSync();
		expect(r.allocation.lines.map((l) => l.amount_paise)).toEqual([60_000, 5_000]);
		expect(r.allocation.over).toBe(true);
	});

	it('a refetch of the same orders updates what each owes and keeps the typed amounts and objects', () => {
		const r = rig([target('o1', 60_000), target('o2', 50_000)], 80_000);
		const [first] = r.allocation.lines;
		r.allocation.edit(first, 12_500);
		r.setTargets([target('o1', 55_000), target('o2', 50_000)]);
		flushSync();
		expect(r.allocation.lines[0]).toBe(first);
		expect(r.allocation.lines[0].owed_paise).toBe(55_000);
		expect(r.allocation.lines[0].amount_paise).toBe(12_500);
		expect(r.allocation.allocated).toBe(12_500 + 20_000); // the other line keeps its seeded part
	});

	it('an existing cheque opens on what it already pays, not on a fresh first-in-first-out split (RCV-I2)', () => {
		const r = rig([target('o1', 60_000), target('o2', 50_000)], 80_000, { o2: 30_000, o1: 50_000 });
		expect(r.allocation.lines.map((l) => [l.order_id, l.amount_paise])).toEqual([
			['o1', 50_000],
			['o2', 30_000]
		]);
		expect(r.allocation.over).toBe(false);
	});

	it('another customer (other orders) starts the split afresh', () => {
		const r = rig([target('o1', 60_000)], 30_000);
		r.allocation.edit(r.allocation.lines[0], 1_000);
		r.setTargets([target('o7', 40_000)]);
		flushSync();
		expect(r.allocation.lines.map((l) => [l.order_id, l.amount_paise])).toEqual([['o7', 30_000]]);
		expect(r.allocation.over).toBe(false);
	});
});
