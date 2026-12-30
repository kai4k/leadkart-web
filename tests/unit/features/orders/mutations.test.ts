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
	mintCreditNote: vi.fn(),
	retryStockRelease: vi.fn(),
	retryStockReservation: vi.fn(),
	packOrder: vi.fn(),
	retryOrderCancellation: vi.fn(),
	confirmOrder: vi.fn()
}));
vi.mock('#lib/features/orders/api.ts', () => gw);
vi.mock('#lib/features/orders/api', () => gw);
vi.mock('#lib/features/inventory/index.ts', () => ({ listProducts: vi.fn() }));

import {
	confirmOrderMutation,
	generateInvoiceMutation,
	mintCreditNoteMutation,
	retryOrderCancellationMutation,
	retryStockReleaseMutation,
	retryStockReservationMutation,
	packOrderMutation
} from '#lib/features/orders/queries.ts';
import { ApiError } from '#lib/api/api-errors.ts';
import { fake } from '../../../support/fake/vitest.ts';
import {
	InvoiceOrderResponse,
	OrderDto,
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

describe.each([
	['stock release', () => retryStockReleaseMutation(), gw.retryStockRelease],
	['stock reservation', () => retryStockReservationMutation(), gw.retryStockReservation],
	['order cancellation', () => retryOrderCancellationMutation(), gw.retryOrderCancellation]
])('Try again on a %s', (_name, make, gwFn) => {
	const vars = { id: 'o1', commandId: 'c0' };

	it('says it was sent again when Go answers the order', async () => {
		gwFn.mockResolvedValue(fake(OrderDto, { id: 'o1' }, TABLE));
		await run(make(), vars);
		expect(toast.success).toHaveBeenCalledWith('Sent again', undefined);
	});

	it('says nothing when the step was already done (409 not_pending, the gateway answers null)', async () => {
		gwFn.mockResolvedValue(null);
		await run(make(), vars);
		expect(toast.success).not.toHaveBeenCalled();
	});
});

describe('confirm refused because the order moved behind the screen', () => {
	it.each(['advance_not_met', 'order_token_withdrawn'])(
		'%s: the order is read again, with no toast',
		async (code) => {
			gw.confirmOrder.mockRejectedValue(
				ApiError.fromResponse(new Response(null, { status: 409 }), { error: code })
			);
			await run(confirmOrderMutation(), { id: 'o1' }).catch(() => {});
			expect(invalidated).toContainEqual(['orders', 'order', 'o1']);
			expect(toast.error).not.toHaveBeenCalled();
		}
	);
});

const conflict = (code: string) =>
	ApiError.fromResponse(new Response(null, { status: 409 }), { error: code });

describe('a write refused because the stock is not what the screen shows', () => {
	it.each([
		[
			'retry',
			() => retryStockReservationMutation(),
			gw.retryStockReservation,
			'order_stock_not_short'
		],
		['pack', () => packOrderMutation(), gw.packOrder, 'order_stock_not_held'],
		['invoice', () => generateInvoiceMutation(), gw.generateInvoice, 'order_stock_not_held']
	])('%s: the order is read again', async (_name, make, gwFn, code) => {
		gwFn.mockRejectedValue(conflict(code));
		await run(make(), { id: 'o1', commandId: 'c0', req: {} }).catch(() => {});
		expect(invalidated).toContainEqual(['orders', 'order', 'o1']);
	});
});
