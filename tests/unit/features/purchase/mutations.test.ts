/**
 * Purchase writes (ADR 0074): a change fills its detail (a 204 re-reads it); a create re-reads the lists, the derived views
 * and the documents that carry its figures; goods in and returns re-read the godown when Inventory answers (the settle), not on the press. A warning Go sends with a
 * create is said with the success.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, type MutationObserver } from '@tanstack/svelte-query';
import { ConflictError } from '#lib/api/api-errors.ts';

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
	postReceipt: vi.fn(),
	retryReceipt: vi.fn(),
	retryDebitNote: vi.fn(),
	recordPayment: vi.fn(),
	issueDebitNote: vi.fn(),
	placeOrder: vi.fn(),
	cancelOrder: vi.fn(),
	updateSupplier: vi.fn(),
	deactivateSupplier: vi.fn(),
	reactivateSupplier: vi.fn()
}));
// the other gateway functions are read when the queries module loads, so only the writes are replaced
vi.mock('#lib/features/purchase/api.ts', async (importOriginal) => ({
	...(await importOriginal<object>()),
	...gw
}));
vi.mock('#lib/features/purchase/api', async (importOriginal) => ({
	...(await importOriginal<object>()),
	...gw
}));

import {
	cancelOrderMutation,
	issueDebitNoteMutation,
	placeOrderMutation,
	postReceiptMutation,
	retryDebitNoteMutation,
	retryReceiptMutation,
	recordPaymentMutation,
	setSupplierActiveMutation,
	updateSupplierMutation
} from '#lib/features/purchase/queries.ts';
import { fakeCreatedNumber } from '../../../support/fake/vitest.ts';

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

const run = (make: () => unknown, vars: unknown) =>
	(make() as MutationObserver<unknown, Error, never>).mutate(vars as never);

describe('a change to one document', () => {
	it('places the answer in its detail and re-reads the lists, not the other documents of its own kind', async () => {
		const order = { id: 'o1', state: 'placed' };
		gw.placeOrder.mockResolvedValue(order);
		await run(placeOrderMutation, { id: 'o1' });
		expect(h.qc.getQueryData(['purchase', 'detail', 'order', 'o1'])).toEqual(order);
		// only the lists an order moves: its own, not every list of the app
		expect(invalidated).toContainEqual(['purchase', 'list', 'orders']);
		expect(invalidated).not.toContainEqual(['purchase', 'list']);
		expect(invalidated).not.toContainEqual(['purchase', 'list', 'suppliers']);
		expect(invalidated).toContainEqual(['purchase', 'derived']);
		expect(invalidated).not.toContainEqual(['purchase']);
		// placing moves no stock
		expect(invalidated.filter((k) => k[0] === 'inventory')).toEqual([]);
	});

	it('a supplier rename re-reads every list (its name is on each document); switching it off re-reads only the suppliers', async () => {
		gw.updateSupplier.mockResolvedValue({ id: 's1' });
		await run(updateSupplierMutation, { id: 's1', body: {} });
		expect(invalidated).toContainEqual(['purchase', 'list']);
		invalidated.length = 0;
		gw.deactivateSupplier.mockResolvedValue({ id: 's1' });
		await run(setSupplierActiveMutation, { id: 's1', active: false });
		expect(invalidated).toContainEqual(['purchase', 'list', 'suppliers']);
		expect(invalidated).not.toContainEqual(['purchase', 'list']);
	});

	it('204: the detail is re-read instead', async () => {
		gw.cancelOrder.mockResolvedValue(null);
		await run(cancelOrderMutation, { id: 'o1', reason: 'Ordered twice' });
		expect(invalidated).toContainEqual(['purchase', 'detail', 'order', 'o1']);
		expect(gw.cancelOrder).toHaveBeenCalledWith('o1', 'Ordered twice');
	});
});

describe('a create', () => {
	it('goods in re-reads the order and materials it fills and the supplier it moves, and not the godown yet', async () => {
		gw.postReceipt.mockResolvedValue({ id: 'g1', number: 'GRN-0001', status: 'received' });
		await run(postReceiptMutation, { supplier_id: 's1' });
		for (const kind of ['order', 'material', 'supplier'])
			expect(invalidated).toContainEqual(['purchase', 'detail', kind]);
		// the stock moves when Inventory answers: the settle re-reads it, not the press
		expect(invalidated.filter((k) => k[0] === 'inventory')).toEqual([]);
		expect(toast.success).toHaveBeenCalledWith('Goods in GRN-0001 saved', undefined);
	});

	it('a receipt Inventory has not answered yet says it is taking the stock in', async () => {
		gw.postReceipt.mockResolvedValue({ id: 'g1', number: 'GRN-0001', status: 'pending' });
		await run(postReceiptMutation, { supplier_id: 's1' });
		expect(toast.success).toHaveBeenCalledWith(
			'Goods in GRN-0001 recorded, taking stock in',
			undefined
		);
	});

	it('a pending return says it is taking the stock out, and re-reads the bill it lowers, not the godown', async () => {
		gw.issueDebitNote.mockResolvedValue({ id: 'd1', number: 'DN-0001', status: 'pending' });
		await run(issueDebitNoteMutation, { supplier_id: 's1' });
		expect(invalidated).toContainEqual(['purchase', 'detail', 'bill']);
		expect(invalidated.filter((k) => k[0] === 'inventory')).toEqual([]);
		expect(toast.success).toHaveBeenCalledWith(
			'Return DN-0001 recorded, taking stock out',
			undefined
		);
	});

	it('a return issued at once says so', async () => {
		gw.issueDebitNote.mockResolvedValue({ id: 'd1', number: 'DN-0002', status: 'issued' });
		await run(issueDebitNoteMutation, { supplier_id: 's1' });
		expect(toast.success).toHaveBeenCalledWith('Return DN-0002 saved', undefined);
	});

	it('a payment re-reads the bills it settled and the supplier, and moves no stock', async () => {
		gw.recordPayment.mockResolvedValue(
			fakeCreatedNumber({ id: 'p1', number: 'SP-0001' }, { lenient: true })
		);
		await run(recordPaymentMutation, { supplier_id: 's1' });
		expect(invalidated).toContainEqual(['purchase', 'detail', 'bill']);
		expect(invalidated).toContainEqual(['purchase', 'detail', 'supplier']);
		expect(invalidated.filter((k) => k[0] === 'inventory')).toEqual([]);
	});

	it('the cash warning is said with the success, as a warning: the payment is recorded', async () => {
		gw.recordPayment.mockResolvedValue({
			id: 'p1',
			number: 'SP-0002',
			warnings: ['cash_over_limit']
		});
		await run(recordPaymentMutation, { supplier_id: 's1' });
		expect(toast.warning).toHaveBeenCalledWith(expect.stringContaining('40A(3)'), undefined);
		expect(toast.warning).toHaveBeenCalledWith(
			expect.stringMatching(/^Payment SP-0002 saved\. /),
			undefined
		);
		expect(toast.success).not.toHaveBeenCalled();
	});
});

describe('Try again (X4E-5)', () => {
	it('sends a stalled receipt again: the answer fills its detail, a 204 re-reads it', async () => {
		const receipt = { id: 'g1', status: 'pending', stalled: false };
		gw.retryReceipt.mockResolvedValue(receipt);
		await run(retryReceiptMutation, { id: 'g1', commandId: 'c1' });
		expect(gw.retryReceipt).toHaveBeenCalledWith('g1', 'c1');
		expect(h.qc.getQueryData(['purchase', 'detail', 'receipt', 'g1'])).toEqual(receipt);
		invalidated.length = 0;
		gw.retryReceipt.mockResolvedValue(null);
		await run(retryReceiptMutation, { id: 'g1', commandId: 'c1' });
		expect(invalidated).toContainEqual(['purchase', 'detail', 'receipt', 'g1']);
	});

	it('sends a stalled return again the same way', async () => {
		const note = { id: 'd1', status: 'pending', stalled: false };
		gw.retryDebitNote.mockResolvedValue(note);
		await run(retryDebitNoteMutation, { id: 'd1', commandId: 'c1' });
		expect(gw.retryDebitNote).toHaveBeenCalledWith('d1', 'c1');
		expect(h.qc.getQueryData(['purchase', 'detail', 'debitNote', 'd1'])).toEqual(note);
	});
});

describe('Try again answered not_pending (X4E-5)', () => {
	const settledMeanwhile = () => new ConflictError(undefined, undefined, 'not_pending');

	it.each([
		['receipt', retryReceiptMutation, gw.retryReceipt, 'g1'],
		['debitNote', retryDebitNoteMutation, gw.retryDebitNote, 'd1']
	] as const)(
		'a %s Inventory already answered is re-read: the screen no longer says Pending',
		async (kind, make, call, id) => {
			call.mockRejectedValue(settledMeanwhile());
			await run(make, { id }).catch(() => undefined);
			expect(invalidated).toContainEqual(['purchase', 'detail', kind, id]);
		}
	);

	it('a retry that worked re-reads nothing on its own account: the answer is written', async () => {
		gw.retryReceipt.mockResolvedValue({ id: 'g1', status: 'pending', stalled: false });
		await run(retryReceiptMutation, { id: 'g1', commandId: 'c1' });
		expect(invalidated).not.toContainEqual(['purchase', 'detail', 'receipt', 'g1']);
	});
});
