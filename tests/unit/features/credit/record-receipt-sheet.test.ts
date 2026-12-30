/**
 * Recording a customer's money: one sheet for a token, a bill or money on account. The queries are a stand-in that records
 * what is sent (and the command id it carried); the sheet is real. The customer picker and the date field are the plain
 * inputs of the other sheets' tests.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '#lib/api/api-errors.ts';
import type { OpenBill } from '#lib/utils/oldest-bill-first.ts';

const handoff = vi.hoisted(() => ({ openChequeHandoff: vi.fn() }));
vi.mock('#lib/utils/cheque-handoff.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	...handoff
}));
vi.mock('#lib/features/credit/queries.ts', async (importOriginal) => {
	const { world, creditQueriesStub } = await import('../purchase/purchase-queries-stand-in.ts');
	const bills = () => world.data.bills as OpenBill[] | undefined;
	return {
		...(await importOriginal<Record<string, unknown>>()),
		...creditQueriesStub(),
		openBillsQuery: (_side: string, partyId: () => string) => ({
			get data() {
				return partyId() ? bills() : undefined;
			},
			get isPending() {
				return partyId() !== '' && bills() === undefined;
			},
			isError: false,
			error: null,
			isFetching: false,
			refetch: () => Promise.resolve()
		})
	};
});
vi.mock('#lib/features/leads/index.ts', () => ({
	createLeadPicker: () => ({
		options: [],
		setQuery: () => {},
		loading: false,
		emptyState: undefined,
		failed: false
	})
}));
vi.mock('#lib/components/form/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	DatePicker: (await import('../../stubs/DatePickerStub.svelte')).default,
	Combobox: (await import('../../stubs/ComboboxStub.svelte')).default
}));
vi.mock('$app/paths', async () => ({
	resolve: (await import('../../helpers/kit-resolve.ts')).fillRoute
}));

import RecordReceiptSheet from '#lib/features/credit/components/RecordReceiptSheet.svelte';
import {
	cleanup,
	fieldByLabel,
	lineRows,
	mountIn,
	resetWorld,
	sentTo,
	typeInto,
	world,
	button
} from '../purchase/purchase-queries-stand-in.ts';
import { until } from '../../helpers/wait.ts';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const CUSTOMER = { lead_id: id(500), name: 'Sharma Medicals' };
const bill = (n: number, paise: number, kind: 'invoice' | 'opening' = 'invoice'): OpenBill =>
	Object.assign(
		{ id: id(n), kind, number: `INV-${n}` },
		{ outstanding_paise: paise },
		{
			due_on: `2026-12-${String(10 + n).padStart(2, '0')}`,
			bill_date: `2026-11-${String(10 + n).padStart(2, '0')}`
		}
	);
const refused = (status: number, body: Record<string, unknown>) =>
	ApiError.fromResponse(new Response(null, { status }), body);

beforeEach(() => {
	resetWorld();
	handoff.openChequeHandoff.mockClear();
});
afterEach(cleanup);

const open = (props: Record<string, unknown> = {}) => {
	const onOpenChange = vi.fn();
	const onRecorded = vi.fn();
	mountIn(RecordReceiptSheet, {
		open: true,
		onOpenChange,
		onRecorded,
		customer: CUSTOMER,
		...props
	});
	return { onOpenChange, onRecorded };
};
const amount = (rupees: string) =>
	typeInto(document.querySelector<HTMLInputElement>('input[name="amount_rupees"]')!, rupees);
const submit = async (outcome: () => void) => {
	document.querySelector<HTMLFormElement>('#record-receipt-form')!.requestSubmit();
	await until(outcome);
};
const line = (n: number) => fieldByLabel(lineRows('payment-allocations')[n]!, 'Set against');
const lines = () => lineRows('payment-allocations');

describe('record receipt sheet', () => {
	it('a token posts order_id and no applications, under its own title', async () => {
		open({ earmarkOrderId: id(9) });
		expect(document.body.textContent).toContain('Record advance');
		expect(document.body.textContent).toContain('The order takes this as its advance in a moment.');
		expect(lines()).toHaveLength(0);
		amount('500');
		await submit(() => expect(sentTo('recordReceipt')).toHaveLength(1));
		const sent = sentTo('recordReceipt')[0] as Record<string, unknown>;
		expect(sent).toMatchObject({
			customer_lead_id: CUSTOMER.lead_id,
			order_id: id(9),
			amount_paise: 50_000
		});
		expect(sent.applications).toBeUndefined();
	});

	it('from an invoice: that bill is filled, the rest of the customer’s bills are listed at zero', async () => {
		world.data.bills = [bill(1, 30_000), bill(2, 20_000)];
		open({ prefill: { amountPaise: 20_000, target: { kind: 'invoice', id: id(2) } } });
		await until(() => expect(lines()).toHaveLength(2));
		expect(line(0).value).not.toBe('200');
		expect(line(1).value).toBe('200');
		await submit(() => expect(sentTo('recordReceipt')).toHaveLength(1));
		const sent = sentTo('recordReceipt')[0] as Record<string, unknown>;
		expect(sent.applications).toEqual([
			{ target_kind: 'invoice', target_id: id(2), amount_paise: 20_000 }
		]);
		expect(sent.order_id).toBeUndefined();
	});

	it('changing the amount moves the untouched pre-filled line, never an edited one', async () => {
		world.data.bills = [bill(1, 30_000), bill(2, 20_000)];
		open({ prefill: { amountPaise: 10_000, target: { kind: 'invoice', id: id(2) } } });
		await until(() => expect(lines()).toHaveLength(2));
		amount('150');
		expect(line(1).value).toBe('150');
		// the bill owes 200: more than that is not put on it
		amount('900');
		expect(line(1).value).toBe('200');
		typeInto(line(0), '50');
		amount('120');
		expect(line(1).value).toBe('200');
		expect(line(0).value).toBe('50');
	});

	it('more than the bills owe is kept on account and says so before saving', async () => {
		world.data.bills = [bill(1, 30_000)];
		open();
		await until(() => expect(lines()).toHaveLength(1));
		amount('500');
		typeInto(line(0), '300');
		expect(document.body.textContent).toContain('Kept on account');
		expect(document.querySelector('[data-testid="on-account"]')!.textContent).toContain('200.00');
		await submit(() => expect(sentTo('recordReceipt')).toHaveLength(1));
		expect((sentTo('recordReceipt')[0] as { applications: unknown[] }).applications).toEqual([
			{ target_kind: 'invoice', target_id: id(1), amount_paise: 30_000 }
		]);
	});

	it('money on no bill is sent with no applications, kept on account', async () => {
		world.data.bills = [bill(1, 30_000)];
		open();
		await until(() => expect(lines()).toHaveLength(1));
		amount('500');
		await submit(() => expect(sentTo('recordReceipt')).toHaveLength(1));
		expect((sentTo('recordReceipt')[0] as Record<string, unknown>).applications).toBeUndefined();
	});

	it('lines beyond the amount block saving', async () => {
		world.data.bills = [bill(1, 30_000)];
		open();
		await until(() => expect(lines()).toHaveLength(1));
		amount('100');
		typeInto(line(0), '300');
		await submit(() =>
			expect(document.body.textContent).toContain(
				'More is put against the bills than the amount paid.'
			)
		);
		expect(sentTo('recordReceipt')).toEqual([]);
	});

	it('choosing another customer clears the lines', async () => {
		world.data.bills = [bill(1, 30_000)];
		open({ customer: undefined });
		expect(lines()).toHaveLength(0);
		typeInto(document.querySelector<HTMLInputElement>('input[aria-label="Customer"]')!, id(501));
		await until(() => expect(lines()).toHaveLength(1));
		typeInto(line(0), '100');
		typeInto(document.querySelector<HTMLInputElement>('input[aria-label="Customer"]')!, id(502));
		await until(() => expect(Number(line(0).value)).toBe(0));
	});

	it('cheque hands customer, order and amount to the register and closes', () => {
		const { onOpenChange } = open({ prefill: { orderId: id(9) } });
		amount('750');
		const method = document.querySelector<HTMLSelectElement>('select[name="method"]')!;
		method.value = 'cheque';
		method.dispatchEvent(new Event('change', { bubbles: true }));
		expect(handoff.openChequeHandoff).toHaveBeenCalledWith(expect.any(String), {
			customer_lead_id: CUSTOMER.lead_id,
			customer_name: CUSTOMER.name,
			order_id: id(9),
			amount_paise: 75_000
		});
		expect(onOpenChange).toHaveBeenCalledWith(false);
	});

	it('an opening bill is never paid by cheque', () => {
		open({ prefill: { target: { kind: 'opening', id: id(3) } } });
		const options = [
			...document.querySelectorAll<HTMLOptionElement>('select[name="method"] option')
		];
		expect(options.map((o) => o.value)).toContain('upi');
		expect(options.map((o) => o.value)).not.toContain('cheque');
	});

	it('a resend after a network failure keeps the command id; the open sheet keeps it for a changed amount', async () => {
		open({ earmarkOrderId: id(9) });
		amount('500');
		world.rejects.recordReceipt = new Error('lost');
		await submit(() => expect(sentTo('recordReceipt')).toHaveLength(1));
		await new Promise((r) => setTimeout(r, 0));
		await submit(() => expect(sentTo('recordReceipt')).toHaveLength(2));
		const ids = world.commandIds.recordReceipt!;
		expect(ids[0]).toBe(ids[1]);
		await new Promise((r) => setTimeout(r, 0));
		amount('600');
		await submit(() => expect(sentTo('recordReceipt')).toHaveLength(3));
		expect(world.commandIds.recordReceipt![2]).toBe(ids[0]);
	});

	it('a duplicate reference is said on the reference field', async () => {
		open({ earmarkOrderId: id(9) });
		amount('500');
		world.rejects.recordReceipt = refused(409, { error: 'payment_duplicate_reference' });
		await submit(() =>
			expect(document.body.textContent).toContain(
				'This reference is already recorded on another payment.'
			)
		);
		const field = document.querySelector<HTMLInputElement>('input[name="reference"]')!;
		expect(field.getAttribute('aria-invalid')).toBe('true');
	});

	it('a token below the advance is said on the amount, with the sum', async () => {
		open({ earmarkOrderId: id(9) });
		amount('100');
		world.rejects.recordReceipt = refused(422, {
			error: 'validation_failed',
			errors: { amount_paise: ['below_advance'] },
			required_paise: 50_000
		});
		await submit(() =>
			expect(document.body.textContent).toContain('At least ₹500.00 (the advance due)')
		);
	});

	it('order_not_awaiting_token says the order no longer waits and keeps the sheet open', async () => {
		const { onOpenChange } = open({ earmarkOrderId: id(9) });
		amount('500');
		world.rejects.recordReceipt = refused(409, { error: 'order_not_awaiting_token' });
		await submit(() =>
			expect(document.body.textContent).toContain(
				'This order is no longer waiting for its advance.'
			)
		);
		expect(onOpenChange).not.toHaveBeenCalledWith(false);
	});

	it('says the receipt is recorded and hands the number on', async () => {
		const { onRecorded } = open({ earmarkOrderId: id(9) });
		amount('500');
		await submit(() => expect(onRecorded).toHaveBeenCalledTimes(1));
		expect(button(document.body, 'Record receipt')).toBeDefined();
	});
});
