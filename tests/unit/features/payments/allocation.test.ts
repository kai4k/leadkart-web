import { describe, expect, it } from 'vitest';
import {
	allocationTargets,
	fifoAllocate,
	slipRow,
	slipStateView
} from '../../../../src/lib/features/payments/view-models';
import type { DepositSlipDto } from '../../../../src/lib/features/payments/schemas';

const due = (order_id: string, invoice_number: string, outstanding: number, inCheques = 0) => ({
	order_id,
	invoice_number,
	outstanding_paise: outstanding,
	in_cheques_paise: inCheques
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

	it('fills the oldest first, each up to what it owes, and keeps the rest unallocated', () => {
		expect(fifoAllocate(100_000, targets)).toEqual([
			{ order_id: 'o1', amount_paise: 60_000 },
			{ order_id: 'o2', amount_paise: 30_000 },
			{ order_id: 'o9', amount_paise: 10_000 }
		]);
		expect(fifoAllocate(40_000, targets)).toEqual([{ order_id: 'o1', amount_paise: 40_000 }]);
		expect(fifoAllocate(500_000, targets).reduce((s, a) => s + a.amount_paise, 0)).toBe(180_000);
	});

	it('allocates nothing for no amount or no target', () => {
		expect(fifoAllocate(0, targets)).toEqual([]);
		expect(fifoAllocate(-5, targets)).toEqual([]);
		expect(fifoAllocate(1_000, [])).toEqual([]);
	});
});

describe('deposit slips', () => {
	const slip = (over: Partial<DepositSlipDto> = {}): DepositSlipDto => ({
		id: '00000000-0000-4000-8000-000000000001',
		number_display: 'DS-0004',
		bank_account_id: '00000000-0000-4000-8000-000000000002',
		bank_label: 'HDFC current (****5678)',
		state: 'draft',
		deposit_on: null,
		cheque_count: 3,
		total_paise: 250_000,
		created_at: '2026-12-01T05:00:00.000Z',
		updated_at: '2026-12-01T05:00:00.000Z',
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
