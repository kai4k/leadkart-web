/**
 * Orders mutations (ADR 0074). An order's child write (invoice, payment, credit note) answers its own envelope, or 204
 * (`null`) once it committed: either way it is a success (the toast says so, with the number when Go sent one) and
 * every read the write changed is re-read.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, type MutationObserver } from '@tanstack/svelte-query';

const h = vi.hoisted(() => ({ qc: undefined as unknown as QueryClient }));
vi.mock('@tanstack/svelte-query', async (importOriginal) =>
	(await import('../../helpers/real-mutations.svelte.ts')).withRealMutations(
		await importOriginal(),
		() => h.qc
	)
);
const toast = vi.hoisted(() => ({ success: vi.fn(), warning: vi.fn(), error: vi.fn() }));
vi.mock('#lib/components/ui/index.ts', () => ({ toast }));
const gw = vi.hoisted(() => ({
	generateInvoice: vi.fn(),
	recordPayment: vi.fn(),
	recordOpeningPayment: vi.fn(),
	mintCreditNote: vi.fn()
}));
vi.mock('#lib/features/orders/api.ts', () => gw);
vi.mock('#lib/features/orders/api', () => gw);
vi.mock('#lib/features/inventory/index.ts', () => ({ listProducts: vi.fn() }));

import {
	generateInvoiceMutation,
	mintCreditNoteMutation,
	recordOpeningPaymentMutation,
	recordPaymentMutation
} from '#lib/features/orders/queries.ts';
import { fake } from '../../../support/fake/vitest.ts';
import {
	InvoiceOrderResponse,
	MintCreditNoteResponse
} from '../../../../src/lib/api/generated/openapi-zod.ts';

// bodies the table names ('i1', 'c1') are what the assertions read: no test is running when the table is built
const TABLE = { seed: 'orders-mutation-answers', lenient: true };

let invalidated: unknown[][];
beforeEach(() => {
	vi.clearAllMocks();
	h.qc = new QueryClient();
	invalidated = [];
	vi.spyOn(h.qc, 'invalidateQueries').mockImplementation((f) => {
		invalidated.push([...(f?.queryKey ?? [])]);
		return Promise.resolve();
	});
});

const run = (m: unknown, vars: unknown) =>
	(m as MutationObserver<unknown, Error, never>).mutate(vars as never);

const OWN_READS = [
	['orders', 'order', 'o1'],
	['orders', 'payments', 'o1'],
	['orders', 'invoice', 'o1'],
	['orders', 'credit-notes', 'o1'],
	['orders', 'order-list']
];

describe.each([
	[
		'invoice',
		() => generateInvoiceMutation(),
		gw.generateInvoice,
		{ id: 'o1' },
		fake(InvoiceOrderResponse, { invoice_id: 'i1', number_display: 'INV-2041' }, TABLE),
		'Invoice INV-2041 issued',
		'Invoice issued'
	],
	[
		'payment',
		() => recordPaymentMutation(),
		gw.recordPayment,
		{ id: 'o1', req: { kind: 'full', method: 'upi', amount_paise: 100 } },
		{ payment_id: 'p1' },
		'Payment recorded',
		'Payment recorded'
	],
	[
		'credit note',
		() => mintCreditNoteMutation(),
		gw.mintCreditNote,
		{ id: 'o1', req: { reason: 'Return', amount_paise: 100 } },
		fake(MintCreditNoteResponse, { credit_note_id: 'c1', number_display: 'CN-0007' }, TABLE),
		'Credit note CN-0007 issued',
		'Credit note issued'
	]
])('%s', (_name, make, gwFn, vars, body, answered, committed) => {
	it("Go's answer: a success with its number, and the order's reads are re-read", async () => {
		gwFn.mockResolvedValue(body);
		await run(make(), vars);
		expect(toast.success).toHaveBeenCalledWith(answered, undefined);
		for (const key of OWN_READS) expect(invalidated).toContainEqual(key);
	});

	it('204 (null): still a success, and every read is re-read', async () => {
		gwFn.mockResolvedValue(null);
		await run(make(), vars);
		expect(toast.success).toHaveBeenCalledWith(committed, undefined);
		expect(toast.error).not.toHaveBeenCalled();
		for (const key of OWN_READS) expect(invalidated).toContainEqual(key);
	});
});

describe('a receipt on an opening receivable (owed before LeadKart)', () => {
	it('is a success, and what customers owe (the Payments root) is re-read', async () => {
		gw.recordOpeningPayment.mockResolvedValue({ payment_id: 'p1' });
		await run(recordOpeningPaymentMutation(), {
			id: 'ob1',
			req: { kind: 'full', method: 'upi', amount_paise: 100 }
		});
		expect(toast.success).toHaveBeenCalledWith('Payment recorded', undefined);
		expect(invalidated).toContainEqual(['payments']);
	});
});
