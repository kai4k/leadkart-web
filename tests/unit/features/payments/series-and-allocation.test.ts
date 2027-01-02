import { describe, expect, it } from 'vitest';
import { ChequeAllocationDto } from '#lib/api/generated/openapi-zod.ts';
import { fake, fakeCheque, fakeChequeLegal, fakeReceivable } from '../../../support/fake/vitest.ts';
import {
	allocationLabel,
	canAllocate,
	chequeSection,
	chequeSeries,
	chequeStateView,
	chequeSteps,
	chequeTiming,
	chequeListParams,
	editTargets
} from '#lib/features/payments/view-models.ts';
import { PAYMENT_VIEWS } from '#lib/features/payments/views.ts';

describe('the settled state and the stale and settled lists', () => {
	it('a settled cheque is a finished one: green, listed under Settled, no timing, only undoing its settlement', () => {
		expect(chequeStateView('settled')).toEqual({ label: 'Settled', variant: 'success' });
		expect(chequeSection('settled')).toBe('settled');
		const c = fakeCheque({ state: 'settled', days_to_stale: -5, legal: null });
		expect(chequeTiming(c)).toBe('');
		expect(Object.values(chequeSteps(c)).filter(Boolean)).toEqual(['settlement']);
		expect(canAllocate(c)).toBe(false);
	});

	it('has a Stale and a Settled section, each Go view of its own', () => {
		const views = PAYMENT_VIEWS.map((v) => v.view);
		expect(views).toContain('stale');
		expect(views).toContain('settled');
		expect(chequeListParams('stale', undefined, '').view).toBe('stale');
		expect(chequeListParams('settled', undefined, '').view).toBe('settled');
	});

	it('a stale cheque in hand can only be handed back, never deposited', () => {
		const steps = chequeSteps(
			fakeCheque({ state: 'in_hand', days_to_date: -100, days_to_stale: -3, legal: null })
		);
		expect(steps.deposit).toBe(false);
		expect(steps.handBack).toBe(true);
		expect(chequeTiming(fakeCheque({ state: 'in_hand', days_to_stale: -3 }))).toBe('stale');
	});
});

describe('the Section 138 complaint', () => {
	const bounced = (stage: Parameters<typeof fakeChequeLegal>[0] extends infer P ? P : never) =>
		chequeSteps(fakeCheque({ state: 'bounced', days_to_stale: 50, legal: fakeChequeLegal(stage) }));

	it('is offered when the window is open, and only then', () => {
		expect(bounced({ stage: 'complaint_window' }).complaint).toBe(true);
		expect(bounced({ stage: 'payment_window' }).complaint).toBe(false);
		expect(bounced({ stage: 'complaint_filed' }).complaint).toBe(false);
		expect(chequeSteps(fakeCheque({ state: 'cleared', legal: null })).complaint).toBe(false);
	});
});

describe('changing what a cheque pays (RCV-I2)', () => {
	const due = (order_id: string, invoice_number: string, outstanding: number, inCheques = 0) =>
		fakeReceivable({
			order_id,
			invoice_number,
			outstanding_paise: outstanding,
			in_cheques_paise: inCheques
		});
	const alloc = (order_id: string, amount_paise: number, invoice_number?: string) =>
		fake(ChequeAllocationDto, {
			order_id,
			amount_paise,
			order_number: `SO-${order_id}`,
			invoice_number
		});

	it('who may allocate: any live cheque, and a cleared one only while a rest is left', () => {
		expect(canAllocate({ state: 'in_hand', unallocated_paise: 0 })).toBe(true);
		expect(canAllocate({ state: 'deposited', unallocated_paise: 0 })).toBe(true);
		expect(canAllocate({ state: 'bounced', unallocated_paise: 0 })).toBe(true);
		expect(canAllocate({ state: 'cleared', unallocated_paise: 0 })).toBe(false);
		expect(canAllocate({ state: 'cleared', unallocated_paise: 100 })).toBe(true);
		expect(canAllocate({ state: 'returned', unallocated_paise: 100 })).toBe(false);
	});

	it('words an allocation by its invoice, else its order, else nothing known', () => {
		expect(allocationLabel({ order_number: 'SO-1', invoice_number: 'INV-9' })).toBe(
			'Invoice INV-9'
		);
		expect(allocationLabel({ order_number: 'SO-1' })).toBe('Advance for SO-1');
		expect(allocationLabel({})).toBe('Order');
	});

	// the orders (Go's ids are UUIDs)
	const [O1, O2, O9] = [1, 2, 9].map((n) => `00000000-0000-4000-8000-00000000000${n}`);

	it("counts the cheque's own promise as owed again, and keeps its lines first", () => {
		const c = { id: 'c1', state: 'in_hand' as const, allocations: [alloc(O1, 40_000, 'INV-1')] };
		const targets = editTargets(
			c,
			[due(O1, 'INV-1', 60_000, 40_000), due(O2, 'INV-2', 50_000, 10_000)],
			[],
			[c, { id: 'c2', state: 'in_hand', allocations: [alloc(O2, 10_000, 'INV-2')] }]
		);
		expect(targets.map((t) => [t.order_id, t.owed_paise])).toEqual([
			[O1, 60_000],
			[O2, 40_000]
		]);
	});

	it('keeps a line whose order the readers no longer list', () => {
		const c = { id: 'c1', state: 'in_hand' as const, allocations: [alloc(O9, 7_000)] };
		const [kept] = editTargets(c, [], [], [c]);
		expect(kept).toMatchObject({ order_id: O9, owed_paise: 7_000, kind: 'token' });
	});

	it('after clearance offers only the other orders: what was paid stays as it is', () => {
		const c = { id: 'c1', state: 'cleared' as const, allocations: [alloc(O1, 40_000, 'INV-1')] };
		const targets = editTargets(
			c,
			[due(O1, 'INV-1', 60_000), due(O2, 'INV-2', 50_000)],
			[{ id: O9, number_display: 'SO-9', grand_total_paise: 90_000 }],
			[c]
		);
		expect(targets.map((t) => t.order_id)).toEqual([O2, O9]);
	});
});

describe('a post-dated set (RCV-I14)', () => {
	const first = { number: '000123', cheque_date: '2027-01-31', amount_paise: 600_000 };

	it('numbers on from the first and dates one a month, month ends kept in range', () => {
		expect(chequeSeries(first, 3)).toEqual([
			{ number: '000123', cheque_date: '2027-01-31', amount_paise: 600_000 },
			{ number: '000124', cheque_date: '2027-02-28', amount_paise: 600_000 },
			{ number: '000125', cheque_date: '2027-03-31', amount_paise: 600_000 }
		]);
	});

	it('is one cheque for a count of one, and at most 24', () => {
		expect(chequeSeries(first, 1)).toHaveLength(1);
		expect(chequeSeries(first, 24)).toHaveLength(24);
		expect(chequeSeries(first, 25)).toEqual([]);
		expect(chequeSeries(first, 0)).toEqual([]);
	});

	it('is empty until the first number and date are real, and when the numbers would pass 999999', () => {
		expect(chequeSeries({ ...first, number: '12' }, 2)).toEqual([]);
		expect(chequeSeries({ ...first, cheque_date: '' }, 2)).toEqual([]);
		expect(chequeSeries({ ...first, number: '999999' }, 2)).toEqual([]);
		expect(chequeSeries({ ...first, number: '999998' }, 2)).toHaveLength(2);
	});
});
