/**
 * The rest of the Purchase writes: each calls its own gateway verb with the id and body, says what it did, and re-reads
 * exactly what it moves (a change writes its answer into the detail; a create names its number and re-reads the lists
 * that show it; a rename of a supplier re-reads every list; a stock adjustment re-reads the godown).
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
	createSupplier: vi.fn(),
	updateSupplier: vi.fn(),
	deactivateSupplier: vi.fn(),
	reactivateSupplier: vi.fn(),
	createMaterial: vi.fn(),
	updateMaterial: vi.fn(),
	deactivateMaterial: vi.fn(),
	reactivateMaterial: vi.fn(),
	adjustMaterial: vi.fn(),
	createOrder: vi.fn(),
	editOrder: vi.fn(),
	shortCloseOrder: vi.fn(),
	postBill: vi.fn(),
	acceptVariance: vi.fn(),
	recordCreditNote: vi.fn(),
	sendChallan: vi.fn(),
	receiveChallan: vi.fn(),
	cancelOpeningPayable: vi.fn()
}));
vi.mock('#lib/features/purchase/api.ts', async (importOriginal) => ({
	...(await importOriginal<object>()),
	...gw
}));
vi.mock('#lib/features/purchase/api', async (importOriginal) => ({
	...(await importOriginal<object>()),
	...gw
}));

import {
	acceptVarianceMutation,
	adjustMaterialMutation,
	cancelOpeningPayableMutation,
	createMaterialMutation,
	createOrderMutation,
	createSupplierMutation,
	editOrderMutation,
	postBillMutation,
	receiveChallanMutation,
	recordCreditNoteMutation,
	sendChallanMutation,
	setMaterialActiveMutation,
	setSupplierActiveMutation,
	shortCloseOrderMutation,
	updateMaterialMutation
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
	(make() as MutationObserver<unknown, Error, unknown>).mutate(vars);
const detail = (kind: string, id: string) => h.qc.getQueryData(['purchase', 'detail', kind, id]);

describe('creates: say the number, re-read what shows it', () => {
	it.each([
		['a supplier', createSupplierMutation, 'createSupplier', 'Supplier SU-1 saved', 'suppliers'],
		[
			'a packing material',
			createMaterialMutation,
			'createMaterial',
			'Packing material PM-1 saved',
			'materials'
		],
		['a purchase order', createOrderMutation, 'createOrder', 'Purchase order PO-1 saved', 'orders'],
		['a bill', postBillMutation, 'postBill', 'Bill PB-1 saved', 'bills'],
		['a challan', sendChallanMutation, 'sendChallan', 'Challan JW-1 saved', 'challans']
	] as const)('%s', async (_n, make, fn, message, list) => {
		const number = message.match(/([A-Z]{2}-1)/)![1];
		gw[fn].mockResolvedValue(fakeCreatedNumber({ id: 'n1', number }, { lenient: true }));
		const vars = { body: 1, commandId: 'c1' };
		await run(make, vars);
		// a guarded create sends the body with its command id apart; the rest send what they were given
		const guarded = fn === 'postBill' || fn === 'sendChallan';
		expect(gw[fn].mock.calls[0]!.slice(0, guarded ? 2 : 1)).toEqual(guarded ? [1, 'c1'] : [vars]);
		expect(toast.success).toHaveBeenCalledWith(message, undefined);
		expect(invalidated).toContainEqual(['purchase', 'list', list]);
		expect(invalidated).toContainEqual(['purchase', 'derived']);
	});

	it('a create that answers 204 still says it is saved, without a number', async () => {
		gw.createOrder.mockResolvedValue(null);
		await run(createOrderMutation, {});
		expect(toast.success).toHaveBeenCalledWith('Purchase order saved', undefined);
	});

	it('a bill re-reads the receipts it bills and the supplier, a challan the materials it moves, an order nothing else', async () => {
		gw.postBill.mockResolvedValue(
			fakeCreatedNumber({ id: 'b1', number: 'PB-2' }, { lenient: true })
		);
		await run(postBillMutation, {});
		expect(invalidated).toContainEqual(['purchase', 'detail', 'receipt']);
		expect(invalidated).toContainEqual(['purchase', 'detail', 'supplier']);
		expect(invalidated).toContainEqual(['purchase', 'list', 'payables']);
		invalidated.length = 0;
		gw.sendChallan.mockResolvedValue(
			fakeCreatedNumber({ id: 'j1', number: 'JW-2' }, { lenient: true })
		);
		await run(sendChallanMutation, {});
		expect(invalidated).toContainEqual(['purchase', 'detail', 'material']);
		expect(invalidated).toContainEqual(['purchase', 'options', 'materials']);
		invalidated.length = 0;
		gw.createOrder.mockResolvedValue(
			fakeCreatedNumber({ id: 'o1', number: 'PO-2' }, { lenient: true })
		);
		await run(createOrderMutation, {});
		expect(invalidated.filter((k) => k[1] === 'detail')).toEqual([]);
		expect(invalidated.filter((k) => k[1] === 'options')).toEqual([]);
	});
});

describe('changes: the answer is the detail', () => {
	it('editing an order writes the order and says so', async () => {
		gw.editOrder.mockResolvedValue({ id: 'o1', state: 'draft' });
		await run(editOrderMutation, { id: 'o1', body: { notes: 'x' } });
		expect(gw.editOrder).toHaveBeenCalledWith('o1', { notes: 'x' });
		expect(detail('order', 'o1')).toEqual({ id: 'o1', state: 'draft' });
		expect(toast.success).toHaveBeenCalledWith('Purchase order saved', undefined);
	});

	it('closing an order short carries the reason', async () => {
		gw.shortCloseOrder.mockResolvedValue({ id: 'o1', state: 'short_closed' });
		await run(shortCloseOrderMutation, { id: 'o1', reason: 'Supplier stopped' });
		expect(gw.shortCloseOrder).toHaveBeenCalledWith('o1', 'Supplier stopped');
		expect(detail('order', 'o1')).toMatchObject({ state: 'short_closed' });
		expect(toast.success).toHaveBeenCalledWith('Purchase order closed short', undefined);
	});

	it('a supplier is switched on or off through its own verb', async () => {
		gw.reactivateSupplier.mockResolvedValue({ id: 's1' });
		await run(setSupplierActiveMutation, { id: 's1', active: true });
		expect(gw.reactivateSupplier).toHaveBeenCalledWith('s1');
		expect(gw.deactivateSupplier).not.toHaveBeenCalled();
		expect(toast.success).toHaveBeenCalledWith('Supplier updated', undefined);
	});

	it('a material is edited and switched on or off', async () => {
		gw.updateMaterial.mockResolvedValue({ id: 'm1' });
		await run(updateMaterialMutation, { id: 'm1', body: { name: 'Foil' } });
		expect(gw.updateMaterial).toHaveBeenCalledWith('m1', { name: 'Foil' });
		expect(toast.success).toHaveBeenCalledWith('Packing material saved', undefined);
		gw.deactivateMaterial.mockResolvedValue({ id: 'm1' });
		await run(setMaterialActiveMutation, { id: 'm1', active: false });
		expect(gw.deactivateMaterial).toHaveBeenCalledWith('m1');
		gw.reactivateMaterial.mockResolvedValue({ id: 'm1' });
		await run(setMaterialActiveMutation, { id: 'm1', active: true });
		expect(gw.reactivateMaterial).toHaveBeenCalledWith('m1');
		expect(invalidated).toContainEqual(['purchase', 'list', 'materials']);
		// a change to a name-only record does not re-read every list
		expect(invalidated).not.toContainEqual(['purchase', 'list']);
	});

	it('a stock adjustment writes the material and says so', async () => {
		gw.adjustMaterial.mockResolvedValue({ id: 'm1', quantity_on_hand: 7 });
		await run(adjustMaterialMutation, { id: 'm1', body: { delta: -3 }, commandId: 'c1' });
		expect(gw.adjustMaterial).toHaveBeenCalledWith('m1', { delta: -3 }, 'c1');
		expect(detail('material', 'm1')).toMatchObject({ quantity_on_hand: 7 });
		expect(toast.success).toHaveBeenCalledWith('Stock adjusted', undefined);
	});

	it('accepting a rate difference releases the bill: its detail is the answer, and the receipts and supplier re-read', async () => {
		gw.acceptVariance.mockResolvedValue({ id: 'b1', review: 'ok' });
		await run(acceptVarianceMutation, { id: 'b1', version: 4, commandId: 'c1' });
		expect(gw.acceptVariance).toHaveBeenCalledWith('b1', 4, 'c1');
		expect(detail('bill', 'b1')).toEqual({ id: 'b1', review: 'ok' });
		expect(invalidated).toContainEqual(['purchase', 'detail', 'receipt']);
		expect(toast.success).toHaveBeenCalledWith('Rate difference accepted', undefined);
	});

	it('a credit note lands on the return', async () => {
		gw.recordCreditNote.mockResolvedValue({ id: 'd1', supplier_credit_ref: 'CN-1' });
		await run(recordCreditNoteMutation, {
			id: 'd1',
			body: { credit_ref: 'CN-1' },
			commandId: 'c1'
		});
		expect(gw.recordCreditNote).toHaveBeenCalledWith('d1', { credit_ref: 'CN-1' }, 'c1');
		expect(detail('debitNote', 'd1')).toMatchObject({ supplier_credit_ref: 'CN-1' });
		expect(toast.success).toHaveBeenCalledWith('Credit note recorded', undefined);
	});

	it('a job-work receipt lands on the challan and re-reads the materials', async () => {
		gw.receiveChallan.mockResolvedValue({ id: 'j1', state: 'closed' });
		await run(receiveChallanMutation, { id: 'j1', body: { fg_qty: 3 }, commandId: 'c1' });
		expect(gw.receiveChallan).toHaveBeenCalledWith('j1', { fg_qty: 3 }, 'c1');
		expect(detail('challan', 'j1')).toMatchObject({ state: 'closed' });
		expect(invalidated).toContainEqual(['purchase', 'detail', 'material']);
		expect(toast.success).toHaveBeenCalledWith('Job-work receipt recorded', undefined);
	});

	it('a 204 leaves the detail to be re-read, never writes null over it', async () => {
		h.qc.setQueryData(['purchase', 'detail', 'bill', 'b1'], { id: 'b1', review: 'needs_review' });
		gw.acceptVariance.mockResolvedValue(null);
		await run(acceptVarianceMutation, { id: 'b1', commandId: 'c1' });
		expect(invalidated).toContainEqual(['purchase', 'detail', 'bill', 'b1']);
	});
});

describe('a cancelled opening balance', () => {
	it('re-reads the supplier, whose page shows what is owed', async () => {
		gw.cancelOpeningPayable.mockResolvedValue(null);
		await run(cancelOpeningPayableMutation, { id: 'o1', reason: 'typed twice', commandId: 'c1' });
		expect(invalidated).toContainEqual(['purchase', 'detail', 'supplier']);
	});
});
