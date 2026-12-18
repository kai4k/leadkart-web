import { describe, expect, it } from 'vitest';
import {
	ChequeAllocationDto,
	DepositSlipChequeDto
} from '../../../../src/lib/api/generated/openapi-zod';
import { fake, fakeCheque, fakeDepositSlip, fakeReceivable } from '../../../support/fake/vitest.ts';
import {
	allocationTargets,
	chequeSection,
	promisedByOrder,
	slipPickerRows,
	slipRow,
	slipStateView
} from '../../../../src/lib/features/payments/view-models';
import { allocationRig } from './allocation-state.svelte.ts';
import type { DepositSlipDto } from '../../../../src/lib/features/payments/schemas';

// a generated invoice row; the pure functions under test key on the order, named here 'o1', 'o2' to read the tables
const due = (order_id: string, invoice_number: string, outstanding: number, inCheques = 0) => ({
	...fakeReceivable(
		{ invoice_number, outstanding_paise: outstanding, in_cheques_paise: inCheques },
		{ seed: `allocation:due:${invoice_number}` }
	),
	order_id
});

describe('allocating a cheque, first in first out', () => {
	const targets = allocationTargets(
		[due('o1', 'INV-1', 60_000), due('o2', 'INV-2', 50_000, 20_000), due('o3', 'INV-3', 0)],
		[{ id: 'o9', number_display: 'SO-0912', grand_total_paise: 90_000 }]
	);

	it('lists the invoices oldest first, skips what is paid or already promised, then the token orders', () => {
		expect(targets.map((t) => [t.order_id, t.owed_paise, t.kind])).toEqual([
			['o1', 60_000, 'invoice'],
			['o2', 30_000, 'invoice'],
			['o9', 90_000, 'token']
		]);
	});

	// the cheque seeds its lines through the shared oldest-first fill, in the order the targets come
	const seeded = (amount: number) => {
		const rig = allocationRig(targets, amount);
		const got = rig.allocation.lines
			.filter((l) => l.amount_paise > 0)
			.map((l) => [l.order_id, l.amount_paise]);
		rig.dispose();
		return got;
	};

	it('fills the oldest first, each up to what it owes, and keeps the rest unallocated', () => {
		expect(seeded(100_000)).toEqual([
			['o1', 60_000],
			['o2', 30_000],
			['o9', 10_000]
		]);
		expect(seeded(40_000)).toEqual([['o1', 40_000]]);
		expect(seeded(500_000).reduce((n, [, p]) => n + (p as number), 0)).toBe(180_000);
	});

	it('a cheque still pays its own order first, then due dates, then tokens', () => {
		const own = allocationTargets(
			[due('o1', 'INV-1', 60_000), due('o2', 'INV-2', 50_000)],
			[{ id: 'o9', number_display: 'SO-0912', grand_total_paise: 90_000 }],
			{ first: 'o2' }
		);
		const rig = allocationRig(own, 70_000);
		expect(rig.allocation.lines.map((l) => [l.order_id, l.amount_paise])).toEqual([
			['o2', 50_000],
			['o1', 20_000],
			['o9', 0]
		]);
		rig.dispose();
	});

	it('allocates nothing for no amount or no target', () => {
		expect(seeded(0)).toEqual([]);
		expect(seeded(-5)).toEqual([]);
		const rig = allocationRig([], 1_000);
		expect(rig.allocation.lines).toEqual([]);
		rig.dispose();
	});
});

describe('what other cheques already cover', () => {
	const cheque = (state: string, allocations: Array<[string, number]>) => ({
		state: state as 'in_hand',
		allocations: allocations.map(([order_id, amount_paise]) => ({
			...fake(ChequeAllocationDto, { amount_paise }, { seed: `allocation:${order_id}` }),
			order_id
		}))
	});

	it('counts the cheques in hand and in clearing, not the cleared, bounced or handed-back', () => {
		expect(
			promisedByOrder([
				cheque('in_hand', [['o9', 30_000]]),
				cheque('deposited', [['o9', 20_000]]),
				cheque('cleared', [['o9', 99_000]]),
				cheque('bounced', [['o9', 99_000]]),
				cheque('returned', [['o9', 99_000]])
			])
		).toEqual({ o9: 50_000 });
	});

	it('a token order owes its total less what cheques already promise; a covered one drops out', () => {
		const tokens = [
			{ id: 'o9', number_display: 'SO-0912', grand_total_paise: 90_000 },
			{ id: 'o8', number_display: 'SO-0911', grand_total_paise: 40_000 }
		];
		const targets = allocationTargets([], tokens, { promised: { o9: 50_000, o8: 40_000 } });
		expect(targets.map((t) => [t.order_id, t.owed_paise])).toEqual([['o9', 40_000]]);
	});

	it('never offers an opening receivable: a cheque pays orders only', () => {
		const opening = fakeReceivable({ document_kind: 'opening', outstanding_paise: 40_000 });
		expect(
			allocationTargets([opening, due('o1', 'INV-1', 60_000)], []).map((t) => t.order_id)
		).toEqual(['o1']);
	});

	it('offers the order the cheque is for first, whatever its due date', () => {
		const dues = [
			due('o1', 'INV-1', 60_000),
			due('o2', 'INV-2', 50_000),
			due('o3', 'INV-3', 10_000)
		];
		expect(allocationTargets(dues, [], { first: 'o3' }).map((t) => t.order_id)).toEqual([
			'o3',
			'o1',
			'o2'
		]);
		expect(allocationTargets(dues, [], { first: 'gone' }).map((t) => t.order_id)).toEqual([
			'o1',
			'o2',
			'o3'
		]);
	});
});

describe('the slip picker (RCV-I7, RCV-I17)', () => {
	const uid = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
	const [A, B, C, S1, S2] = [1, 2, 3, 4, 5].map(uid);
	const offered = (id: string, days_to_stale = 40) =>
		fakeCheque({ id, number: '000001', drawer_name: `Drawer ${id}`, days_to_stale });
	const onSlip = (cheque_id: string) =>
		fake(DepositSlipChequeDto, {
			cheque_id,
			number: '000009',
			drawer_name: `Drawer ${cheque_id}`,
			state: 'in_hand'
		});

	it('never offers a stale cheque: the slip would fail whole', () => {
		const rows = slipPickerRows([offered(A), offered(B, -1), offered(C, 0)]);
		expect(rows.map((r) => r.id)).toEqual([A, C]);
	});

	it("editing a draft lists the slip's own cheques first, once, then the others", () => {
		const rows = slipPickerRows([offered(A), offered(S1)], [onSlip(S1), onSlip(S2)]);
		expect(rows.map((r) => r.id)).toEqual([S1, S2, A]);
	});

	it('a cheque links to the section its state is listed in', () => {
		expect(chequeSection('in_hand')).toBe('to-deposit');
		expect(chequeSection('deposited')).toBe('in-clearing');
		expect(chequeSection('returned')).toBe('returned');
	});
});

describe('deposit slips', () => {
	const slip = (over: Partial<DepositSlipDto> = {}): DepositSlipDto =>
		fakeDepositSlip({
			number_display: 'DS-0004',
			bank_label: 'HDFC current (****5678)',
			state: 'draft',
			deposit_on: null,
			cheque_count: 3,
			total_paise: 250_000,
			...over
		});

	it('words a slip as a row with its state', () => {
		expect(slipRow(slip())).toMatchObject({
			title: 'DS-0004',
			sub: 'HDFC current (****5678)',
			meta: '3 cheques',
			amount_paise: 250_000,
			status: { label: 'Draft', variant: 'neutral' }
		});
		expect(slipRow(slip({ cheque_count: 1 })).meta).toBe('1 cheque');
		expect(slipStateView('deposited')).toEqual({ label: 'At the bank', variant: 'info' });
	});
});
