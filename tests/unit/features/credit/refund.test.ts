/**
 * Paying money back: an advance on a receipt, or an overpaid invoice (sent to its order as a payment of kind refund),
 * and the undo of a refund. The queries are a stand-in that records what is sent; the sheet and the list are real.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '#lib/api/api-errors.ts';
import { AdvanceRefundDto } from '#lib/api/generated/contract/orders.ts';
import { fake } from '../../../support/fake/index.ts';

vi.mock('#lib/features/credit/queries.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	...(await import('../purchase/purchase-queries-stand-in.ts')).creditQueriesStub()
}));
vi.mock('#lib/components/form/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	DatePicker: (await import('../../stubs/DatePickerStub.svelte')).default
}));

import ReceiptRefunds from '#lib/features/credit/components/ReceiptRefunds.svelte';
import RecordRefundSheet from '#lib/features/credit/components/RecordRefundSheet.svelte';
import { refundRows } from '#lib/features/credit/view-models.ts';
import {
	button,
	cleanup,
	mountIn,
	resetWorld,
	sentTo,
	typeInto,
	world
} from '../purchase/purchase-queries-stand-in.ts';
import { openDialog, until } from '../../helpers/wait.ts';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const refused = (status: number, body: Record<string, unknown>) =>
	ApiError.fromResponse(new Response(null, { status }), body);

beforeEach(resetWorld);
afterEach(cleanup);

const open = (kind: 'receipt' | 'order', maxPaise = 50_000) =>
	mountIn(RecordRefundSheet, {
		open: true,
		onOpenChange: vi.fn(),
		from: { kind, id: id(7) },
		customerName: 'Sharma Medicals',
		maxPaise
	});
const amount = (rupees: string) =>
	typeInto(document.querySelector<HTMLInputElement>('input[name="amount_rupees"]')!, rupees);
const submit = async (outcome: () => void) => {
	document.querySelector<HTMLFormElement>('#record-refund-form')!.requestSubmit();
	await until(outcome);
};

describe('refund sheet', () => {
	it('refunds part of an advance: the amount typed, dated, with its command id', async () => {
		open('receipt');
		expect(document.body.textContent).toContain('At most ₹500.00');
		amount('200');
		await submit(() => expect(sentTo('refundAdvance')).toHaveLength(1));
		expect(sentTo('refundAdvance')[0]).toMatchObject({ amount_paise: 20_000, method: 'neft' });
		expect((sentTo('refundAdvance')[0] as Record<string, unknown>).refunded_on).toBeTruthy();
		expect(world.commandIds.refundAdvance).toHaveLength(1);
		expect(sentTo('refundOrder')).toHaveLength(0);
	});

	it('starts at the most that can be paid back, and refuses more before asking Go', async () => {
		open('receipt');
		expect(document.querySelector<HTMLInputElement>('input[name="amount_rupees"]')!.value).toBe(
			'500'
		);
		amount('900');
		document.querySelector<HTMLFormElement>('#record-refund-form')!.requestSubmit();
		await until(() =>
			expect(document.body.textContent).toContain('That is more than can be paid back.')
		);
		expect(sentTo('refundAdvance')).toHaveLength(0);
	});

	it('exceeds_credit is said on the amount', async () => {
		open('receipt');
		world.rejects.refundAdvance = refused(409, { error: 'exceeds_credit' });
		await submit(() =>
			expect(document.body.textContent).toContain('That is more than the credit left.')
		);
		const field = document.querySelector<HTMLInputElement>('input[name="amount_rupees"]')!;
		expect(field.getAttribute('aria-invalid')).toBe('true');
	});

	it('a day after today is said on the day, a receipt that holds no credit in the banner', async () => {
		open('receipt');
		world.rejects.refundAdvance = refused(422, { error: 'date_in_future' });
		await submit(() =>
			expect(document.body.textContent).toContain("That date can't be after today.")
		);
		world.rejects.refundAdvance = refused(409, { error: 'source_not_credit' });
		await submit(() =>
			expect(document.body.textContent).toContain('There is no credit left here to use.')
		);
	});

	it('an overpaid invoice goes to its order as kind refund, dated paid_on and never received_at', async () => {
		open('order');
		await submit(() => expect(sentTo('refundOrder')).toHaveLength(1));
		expect(sentTo('refundOrder')[0]).toMatchObject({
			kind: 'refund',
			method: 'neft',
			amount_paise: 50_000,
			paid_on: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/)
		});
		expect(sentTo('refundOrder')[0]).not.toHaveProperty('received_at');
		expect(sentTo('refundAdvance')).toHaveLength(0);
	});

	it.each([
		['date_in_future', "That date can't be after today."],
		['before_money', 'before'],
		['conflicts_with_received_at', 'does not match the time']
	])('an order refund day Go refuses (%s) is said on the day', async (code, said) => {
		open('order');
		world.rejects.refundOrder = ApiError.fromResponse(new Response(null, { status: 422 }), {
			error: 'validation_failed',
			errors: { paid_on: [code] }
		});
		await submit(() => expect(document.body.textContent).toContain(said));
		expect(
			document.querySelector('input[aria-label="Refunded on"], [data-slot="date-field-input"]')
		).not.toBeNull();
	});

	it('the open sheet sends every press under one command id', async () => {
		open('receipt');
		world.rejects.refundAdvance = new Error('lost');
		await submit(() => expect(world.commandIds.refundAdvance).toHaveLength(1));
		await new Promise((r) => setTimeout(r, 0));
		await submit(() => expect(world.commandIds.refundAdvance).toHaveLength(2));
		const ids = world.commandIds.refundAdvance!;
		expect(ids[1]).toBe(ids[0]);
		await new Promise((r) => setTimeout(r, 0));
		amount('100');
		await submit(() => expect(world.commandIds.refundAdvance).toHaveLength(3));
		expect(ids[2]).toBe(ids[0]);
	});
});

const refund = (n: number, over: Record<string, unknown> = {}) =>
	fake(AdvanceRefundDto, { id: id(n), number: `RFD-000${n}`, amount_paise: 10_000, ...over });

describe('refunds of a receipt', () => {
	it('folds a reversal into its refund: struck through with its reason, no Undo', () => {
		const done = refund(1, { reversed_by_id: id(2) });
		const undo = refund(2, { number: undefined, reverses_id: id(1), reason: 'wrong customer' });
		const rows = refundRows([done, undo, refund(3)]);
		expect(rows.map((r) => r.number)).toEqual(['RFD-0001', 'RFD-0003']);
		expect(rows[0]!.undone?.reason).toBe('wrong customer');

		mountIn(ReceiptRefunds, { refunds: [done, undo, refund(3)], canUndo: true });
		const lines = [...document.querySelectorAll('[data-testid="receipt-refund"]')];
		expect(lines).toHaveLength(2);
		expect(lines[0]!.querySelector('.line-through')).not.toBeNull();
		expect(lines[0]!.textContent).toContain('Undone');
		expect(button(lines[0] as HTMLElement, 'Undo')).toBeUndefined();
		expect(button(lines[1] as HTMLElement, 'Undo')).not.toBeNull();
	});

	it('Undo asks a reason and sends it with a command id', async () => {
		mountIn(ReceiptRefunds, { refunds: [refund(3)], canUndo: true });
		button(document.body, 'Undo')!.click();
		const dialog = await openDialog('goes back on the customer');
		const reason = dialog.querySelector<HTMLTextAreaElement>('textarea')!;
		reason.value = 'paid back twice';
		reason.dispatchEvent(new Event('input', { bubbles: true }));
		await until(() => expect(button(dialog, 'Undo refund')!.disabled).toBe(false));
		button(dialog, 'Undo refund')!.click();
		await until(() => expect(sentTo('undoRefund')).toHaveLength(1));
		expect(sentTo('undoRefund')[0]).toMatchObject({ id: id(3), reason: 'paid back twice' });
	});

	it('a reader who may not record sees the refunds and no Undo; none, nothing at all', () => {
		mountIn(ReceiptRefunds, { refunds: [refund(3)], canUndo: false });
		expect(button(document.body, 'Undo')).toBeUndefined();
		cleanup();
		const root = mountIn(ReceiptRefunds, { refunds: [], canUndo: true });
		expect(root.querySelector('[data-testid="receipt-refunds"]')).toBeNull();
	});
});
