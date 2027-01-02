/**
 * The Purchase forms: each opens with what its document needs, refuses what Go would refuse before it is sent, and sends
 * Go's body (paise, ISO dates, blanks left out) for what a person typed. The queries module is a stand-in that records what
 * is sent; the sheets, their fields and the shared pieces they use (line editor, typeahead, payment fields) are real.
 */
import { type Component, flushSync } from 'svelte';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, ConflictError, ValidationError } from '#lib/api/api-errors.ts';

vi.mock('#lib/features/purchase/queries.ts', async (importOriginal) =>
	(await import('./purchase-queries-stand-in.ts')).queriesStub(
		await importOriginal<{ purchaseKeys: unknown }>()
	)
);
vi.mock('#lib/features/purchase/queries', async (importOriginal) =>
	(await import('./purchase-queries-stand-in.ts')).queriesStub(
		await importOriginal<{ purchaseKeys: unknown }>()
	)
);
vi.mock('#lib/features/credit/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	openBillsQuery: (await import('./purchase-queries-stand-in.ts')).openBillsStub()
}));
vi.mock('@tanstack/svelte-query', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	useQueryClient: () => ({
		fetchQuery: (o: { queryFn: (c: { signal: AbortSignal }) => unknown }) =>
			Promise.resolve(o.queryFn({ signal: new AbortController().signal }))
	}),
	// the batches of the medicine a return picks (BatchAdder): its options are read as the binding would, and its
	// read runs once it is enabled (the inventory gateway is a stand-in)
	createQuery: (
		options: () => {
			queryKey: unknown[];
			queryFn: (c: { signal: AbortSignal }) => unknown;
			enabled: boolean;
		}
	) => ({
		get data() {
			const o = options();
			if (o.enabled && o.queryKey.includes('batches-of'))
				globalThis.__batchRead ??= o.queryFn({ signal: new AbortController().signal });
			return globalThis.__batches;
		},
		get isPending() {
			return globalThis.__batchesPending ?? false;
		},
		get isError() {
			return globalThis.__batchesError !== undefined;
		},
		get error() {
			return globalThis.__batchesError ?? null;
		},
		refetch: () => Promise.resolve()
	})
}));
vi.mock('#lib/features/purchase/api.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	getOrder: () => Promise.resolve(globalThis.__order),
	getReceipt: () => {
		const { __receipt, __receiptError } = globalThis;
		return __receiptError ? Promise.reject(__receiptError) : Promise.resolve(__receipt);
	}
}));
vi.mock('#lib/features/purchase/api', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	getOrder: () => Promise.resolve(globalThis.__order),
	getReceipt: () => {
		const { __receipt, __receiptError } = globalThis;
		return __receiptError ? Promise.reject(__receiptError) : Promise.resolve(__receipt);
	}
}));
vi.mock('#lib/features/inventory/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	createProductPicker: () => {
		const products = () => globalThis.__products ?? [];
		return {
			setQuery: () => {},
			get options() {
				return products().map((p) => ({ value: p.id, label: p.name }));
			},
			get hits() {
				return products();
			},
			loading: false,
			failed: false,
			emptyState: 'No product matches'
		};
	},
	listBatchRegister: (params: unknown) => {
		globalThis.__batchReads.push(params);
		return Promise.resolve(globalThis.__registerPages.shift() ?? { items: [], has_more: false });
	}
}));
vi.mock('#lib/features/auth/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	session: {
		canAny: (...p: string[]) => p.some((x) => globalThis.__held.has(x)),
		can: (x: string) => globalThis.__held.has(x),
		principal: { membershipId: 'me' }
	}
}));
vi.mock('$app/paths', async () => ({
	resolve: (await import('../../helpers/kit-resolve.ts')).fillRoute
}));

import { P } from '#lib/features/auth/index.ts';
import { toast } from '#lib/components/ui/index.ts';
import BillFormSheet from '#lib/features/purchase/components/BillFormSheet.svelte';
import ChallanFormSheet from '#lib/features/purchase/components/ChallanFormSheet.svelte';
import ChallanReceiptFormSheet from '#lib/features/purchase/components/ChallanReceiptFormSheet.svelte';
import DebitNoteFormSheet from '#lib/features/purchase/components/DebitNoteFormSheet.svelte';
import MaterialFormSheet from '#lib/features/purchase/components/MaterialFormSheet.svelte';
import OrderFormSheet from '#lib/features/purchase/components/OrderFormSheet.svelte';
import PaymentFormSheet from '#lib/features/purchase/components/PaymentFormSheet.svelte';
import ReceiptFormSheet from '#lib/features/purchase/components/ReceiptFormSheet.svelte';
import SupplierFormSheet from '#lib/features/purchase/components/SupplierFormSheet.svelte';
import {
	fake,
	fakeBatch,
	fakeChallan,
	fakeGoodsReceipt,
	fakePayable,
	fakeProduct,
	fakePurchaseBill,
	fakePurchaseBillLine,
	fakePurchaseBillPreview,
	fakePurchaseMaterial,
	fakePurchaseOrder,
	fakePurchaseSupplier
} from '../../../support/fake/vitest.ts';
import {
	PurchaseBillLine,
	PurchaseChallanLine,
	PurchaseOrderLine,
	PurchaseReceiptLine
} from '#lib/api/generated/index.ts';
import { supplierFormSchemaFor } from '#lib/features/purchase/schemas.ts';
import { supplierFormInitial } from '#lib/features/purchase/view-models.ts';
import { comboboxTrigger, searchCombobox } from '../../helpers/combobox.ts';
import { reactiveProps } from '../../helpers/reactive-props.svelte.ts';
import {
	button,
	choose,
	addOffered,
	chooseOffered,
	cleanup,
	fieldByLabel,
	fill,
	lineRows,
	mountIn,
	typeInto,
	resetWorld,
	sentTo,
	world
} from './purchase-queries-stand-in.ts';
import { shown, until, drained } from '../../helpers/wait.ts';

const g = globalThis;
const SUP = '00000000-0000-4000-8000-0000000000a1';
const GONE = '00000000-0000-4000-8000-0000000000a9';
const ITEM = '00000000-0000-4000-8000-0000000000c1';
const hold = (...p: string[]) => {
	world.held = new Set(p);
	g.__held = world.held;
};
beforeAll(() => {
	Element.prototype.scrollIntoView ??= vi.fn();
});
beforeEach(() => {
	resetWorld();
	g.__held = world.held;
	g.__batches = [];
	g.__batchReads = [];
	g.__batchRead = undefined;
	g.__registerPages = [];
	g.__batchesPending = false;
	g.__batchesError = undefined;
	g.__receiptError = undefined;
	world.data.supplierOptions = {
		truncated: false,
		items: [
			{ id: SUP, name: 'Alpha Labs', kind: 'manufacturer', is_active: true },
			{ id: 'inactive-1', name: 'Gone Ltd', kind: 'other', is_active: false }
		]
	};
	world.data.materialOptions = {
		truncated: false,
		items: [
			fakePurchaseMaterial({
				id: ITEM,
				name: 'Carton 5ply',
				unit: 'pcs',
				quantity_on_hand: 50,
				is_active: true
			})
		]
	};
	globalThis.__products = [
		fakeProduct({ id: ITEM, name: 'Cough Syrup 100ml', gst_rate_bps: 1800, hsn_code: '3004' })
	];
});
afterEach(cleanup);

const open = (C: Component<never, object, string>, props: Record<string, unknown> = {}) => {
	const onOpenChange = vi.fn();
	const onCreated = vi.fn();
	mountIn(C, { open: true, onOpenChange, onCreated, ...props });
	return {
		onOpenChange,
		onCreated,
		dialog: document.querySelector('[role="dialog"]')! as HTMLElement
	};
};
/** Submits the form and waits until `outcome` holds (what was sent, what is marked), never for a fixed time. */
const submit = async (formId: string, outcome: () => void) => {
	document.querySelector<HTMLFormElement>(`#${formId}`)!.requestSubmit();
	await until(outcome);
};
const invalid = () => document.querySelectorAll('[aria-invalid="true"], [role="alert"]').length;
/** Picks the option whose text starts with `prefix` (an option may carry a second line, like stock on hand). */
async function pickStarting(prefix: string): Promise<void> {
	const option = await until(() => {
		const found = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find((o) =>
			(o.textContent ?? '').trim().startsWith(prefix)
		);
		if (!found) throw new Error(`no option starts with ${prefix}`);
		return found;
	});
	option.click();
	flushSync();
}

describe('supplier form', () => {
	it('a new supplier needs a name and a two-digit state code before anything is sent', async () => {
		open(SupplierFormSheet);
		await submit('supplier-form', () => {
			expect(invalid()).toBeGreaterThan(0);
			expect(sentTo('createSupplier')).toEqual([]);
		});
	});

	it('a new supplier is sent as typed, defaulting to a manufacturer on 30 days, and reports its id', async () => {
		const { onCreated } = open(SupplierFormSheet);
		fill(document, 'name', 'Alpha Labs');
		choose(document, 'state_code', '27');
		await submit('supplier-form', () => expect(onCreated).toHaveBeenCalledWith('new-id'));
		expect(sentTo('createSupplier')).toHaveLength(1);
		expect(sentTo('createSupplier')[0]).toMatchObject({
			name: 'Alpha Labs',
			state_code: '27',
			kind: 'manufacturer',
			payment_terms_days: 30
		});
	});

	it('changing a supplier starts from what is saved and sends the change to that supplier', async () => {
		const s = fakePurchaseSupplier({
			name: 'Old Name',
			state_code: '29',
			gstin: '29AAAAA0000A1Z5',
			pan: 'AAAAA0000A',
			phone: '9876543210',
			email: 'a@b.in',
			address: 'Unit 4',
			payment_terms_days: 30,
			msme_category: undefined,
			msme_udyam: '',
			drug_licence: '',
			mfg_licence: ''
		});
		open(SupplierFormSheet, { supplier: s });
		expect((document.querySelector('[name="name"]') as HTMLInputElement).value).toBe('Old Name');
		fill(document, 'name', 'New Name');
		await submit('supplier-form', () =>
			expect(sentTo('updateSupplier')).toEqual([
				{ id: s.id, body: expect.objectContaining({ name: 'New Name', state_code: '29' }) }
			])
		);
		expect(sentTo('createSupplier')).toEqual([]);
	});

	// review I-2 (BFF 5ac): an imported supplier without a state saves other details with the state still open; the
	// field says what the gap holds back, and a state once chosen is sent
	it('a supplier an import left without a state saves its other details, the state left open', async () => {
		const s = fakePurchaseSupplier({
			state_code: '',
			missing_fields: [{ field: 'state', blocks: ['purchasing'] }]
		});
		open(SupplierFormSheet, { supplier: s });
		const described = fieldByLabel(document, 'State').getAttribute('aria-describedby') ?? '';
		const said = described.split(' ').map((id) => document.getElementById(id)?.textContent ?? '');
		expect(said.join(' ')).toContain('Until it has one');
		fill(document, 'drug_licence', 'DL-20B-1234');
		await submit('supplier-form', () => expect(sentTo('updateSupplier')).toHaveLength(1));
		const [{ body }] = sentTo('updateSupplier') as [{ body: Record<string, unknown> }];
		expect(body.drug_licence).toBe('DL-20B-1234');
		expect(body).not.toHaveProperty('state_code');
	});

	it('the state is open only while the gap is: a new supplier and one with a state still need one', () => {
		const blank = supplierFormInitial();
		const named = { ...blank, name: 'Alpha Labs' };
		const gap = fakePurchaseSupplier({ state_code: '' });
		const held = fakePurchaseSupplier({ state_code: '29' });
		expect(supplierFormSchemaFor(gap).safeParse(named).success).toBe(true);
		expect(supplierFormSchemaFor(gap).safeParse({ ...named, state_code: '9' }).success).toBe(false);
		expect(supplierFormSchemaFor(gap).safeParse({ ...named, state_code: '27' }).success).toBe(true);
		expect(supplierFormSchemaFor(held).safeParse(named).success).toBe(false);
		expect(supplierFormSchemaFor(undefined).safeParse(named).success).toBe(false);
	});

	it('a field Go refuses is shown on that field and the sheet stays', async () => {
		world.rejects.createSupplier = new ValidationError({ gstin: 'invalid_gstin' }, 422);
		const { onOpenChange } = open(SupplierFormSheet);
		fill(document, 'name', 'Alpha Labs');
		choose(document, 'state_code', '27');
		await submit('supplier-form', () => {
			expect(sentTo('createSupplier')).toHaveLength(1);
			expect(invalid()).toBeGreaterThan(0);
		});
		expect(onOpenChange).not.toHaveBeenCalledWith(false);
	});
});

describe('packing material form', () => {
	it('a new material defaults to pieces at 18% and sends the rate in basis points', async () => {
		const { onCreated } = open(MaterialFormSheet);
		fill(document, 'name', 'Carton 5ply');
		await submit('material-form', () => expect(onCreated).toHaveBeenCalledWith('new-id'));
		expect(sentTo('createMaterial')[0]).toEqual({
			name: 'Carton 5ply',
			unit: 'pcs',
			hsn: '',
			gst_rate_bps: 1800,
			reorder_level: 0
		});
	});

	it('a name is needed', async () => {
		open(MaterialFormSheet);
		await submit('material-form', () => {
			expect(invalid()).toBeGreaterThan(0);
			expect(sentTo('createMaterial')).toEqual([]);
		});
	});

	it('changing a material sends only an update, with the picked GST slab as basis points', async () => {
		const m = fakePurchaseMaterial({
			name: 'Foil',
			unit: 'kg',
			hsn: '7607',
			gst_rate_bps: 1800,
			reorder_level: 10
		});
		open(MaterialFormSheet, { material: m });
		choose(document, 'gst_rate_slab', '500');
		await submit('material-form', () =>
			expect(sentTo('updateMaterial')).toEqual([
				{
					id: m.id,
					body: expect.objectContaining({
						name: 'Foil',
						unit: 'kg',
						gst_rate_bps: 500,
						reorder_level: 10
					})
				}
			])
		);
		expect(sentTo('createMaterial')).toEqual([]);
	});
});

describe('purchase order form', () => {
	const addCartonViaSearch = async () => {
		await searchCombobox(comboboxTrigger('Add an item'), 'Cart');
		await pickStarting('Cough Syrup 100ml');
	};

	it('needs a supplier and at least one line', async () => {
		open(OrderFormSheet);
		await submit('purchase-order-form', () => {
			expect(invalid()).toBeGreaterThan(0);
			expect(sentTo('createOrder')).toEqual([]);
		});
	});

	it('adds a medicine line once, and sends the order with the rate in paise', async () => {
		const { onCreated } = open(OrderFormSheet);
		choose(document, 'supplier_id', SUP);
		await addCartonViaSearch();
		const lines = await shown('[data-testid="order-lines"]', 'Cough Syrup 100ml');
		// picking the same item again adds nothing
		await addCartonViaSearch();
		expect(lineRows('order-lines').length).toBe(1);
		typeInto(fieldByLabel(lines, 'Rate per unit'), '12.50');
		typeInto(fieldByLabel(lines, 'Quantity'), '8');
		await until(() => {
			expect(document.body.textContent).toContain('Order value before GST');
			expect(document.body.textContent).toContain('100.00');
		});
		await submit('purchase-order-form', () => expect(onCreated).toHaveBeenCalledWith('new-id'));
		const body = sentTo('createOrder')[0] as {
			supplier_id: string;
			lines: Array<Record<string, unknown>>;
		};
		expect(body.supplier_id).toBe(SUP);
		expect(body.lines).toHaveLength(1);
		expect(body.lines[0]).toMatchObject({
			kind: 'product',
			item_id: ITEM,
			ordered_qty: 8,
			free_qty: 0,
			rate_paise: 1250
		});
	});

	it('changing a draft keeps its supplier (it cannot be switched) and sends an edit', async () => {
		const order = fakePurchaseOrder({
			state: 'draft',
			supplier_id: SUP,
			number: 'PO-3',
			version: 7,
			notes: '',
			lines: [
				fake(PurchaseOrderLine, {
					kind: 'material',
					item_id: ITEM,
					description: 'Carton 5ply',
					ordered_qty: 10,
					free_qty: 0,
					rate_paise: 250
				})
			]
		});
		open(OrderFormSheet, { order });
		expect(document.body.textContent).toContain('Change PO-3');
		expect(
			(document.querySelector('select[name="supplier_id"]') as HTMLSelectElement).disabled
		).toBe(true);
		await submit('purchase-order-form', () =>
			expect(sentTo('editOrder')).toEqual([
				{
					id: order.id,
					body: expect.objectContaining({
						// the version the form was opened on; Go refuses a save over a newer one
						expected_version: 7,
						supplier_id: SUP,
						lines: [expect.objectContaining({ item_id: ITEM, ordered_qty: 10, rate_paise: 250 })]
					})
				}
			])
		);
	});

	it('Go saying the order moved on is said on the sheet', async () => {
		world.rejects.editOrder = new ConflictError('moved');
		const order = fakePurchaseOrder({
			supplier_id: SUP,
			lines: [
				fake(PurchaseOrderLine, {
					kind: 'material',
					item_id: ITEM,
					ordered_qty: 1,
					rate_paise: 100
				})
			]
		});
		open(OrderFormSheet, { order });
		await submit('purchase-order-form', () =>
			expect(document.body.textContent).toContain('This order can no longer be changed.')
		);
	});
});

describe('goods in form', () => {
	const order = () =>
		fakePurchaseOrder({
			supplier_id: SUP,
			lines: [
				fake(PurchaseOrderLine, {
					line_no: 1,
					kind: 'material',
					item_id: ITEM,
					description: 'Carton 5ply',
					ordered_qty: 100,
					received_qty: 40,
					rate_paise: 200
				})
			]
		});

	it('booked against an order it starts with what is still open, at the order’s rate, and sends the order line', async () => {
		const o = order();
		const { onCreated } = open(ReceiptFormSheet, { order: o });
		expect(document.querySelector('[data-testid="receipt-lines"]')!.textContent).toContain(
			'Carton 5ply'
		);
		expect(document.body.textContent).toContain('Order line 1');
		fill(document, 'supplier_ref', 'DC-9');
		await submit('goods-receipt-form', () => expect(onCreated).toHaveBeenCalledWith('new-id'));
		const body = sentTo('postReceipt')[0] as {
			purchase_order_id: string;
			supplier_ref: string;
			lines: Array<Record<string, unknown>>;
		};
		expect(body).toMatchObject({ supplier_id: SUP, purchase_order_id: o.id, supplier_ref: 'DC-9' });
		expect(body.lines[0]).toMatchObject({
			item_id: ITEM,
			po_line_no: 1,
			received_qty: 60,
			rate_paise: 200
		});
	});

	it('needs the supplier’s reference', async () => {
		open(ReceiptFormSheet, { order: order() });
		await submit('goods-receipt-form', () => {
			expect(invalid()).toBeGreaterThan(0);
			expect(sentTo('postReceipt')).toEqual([]);
		});
	});

	it('without an order, choosing a supplier offers its open orders; picking one fills the lines from it', async () => {
		const o = order();
		g.__order = o;
		world.data.awaitingOrders = [{ id: o.id, number: 'PO-5', expected_on: '2026-12-10' }];
		open(ReceiptFormSheet);
		expect(document.querySelector('select[name="purchase_order_id"]')).toBeNull();
		choose(document, 'supplier_id', SUP);
		await until(() => {
			const labels = [...document.querySelectorAll('option')].map((x) => x.textContent?.trim());
			expect(labels.some((t) => t?.includes('PO-5 · 2026-12-10'))).toBe(true);
		});
		const pick = [...document.querySelectorAll<HTMLSelectElement>('select')].find((s) =>
			[...s.options].some((x) => x.value === o.id)
		)!;
		pick.value = o.id;
		pick.dispatchEvent(new Event('change', { bubbles: true }));
		await shown('[data-testid="receipt-lines"]', 'Carton 5ply');
	});

	it('a medicine line needs its batch, both dates and the MRP before it can be booked', async () => {
		const o = fakePurchaseOrder({
			supplier_id: SUP,
			lines: [
				fake(PurchaseOrderLine, {
					line_no: 1,
					kind: 'product',
					item_id: ITEM,
					description: 'Syrup',
					ordered_qty: 10,
					received_qty: 0,
					rate_paise: 500
				})
			]
		});
		open(ReceiptFormSheet, { order: o });
		fill(document, 'supplier_ref', 'DC-1');
		await submit('goods-receipt-form', () => {
			expect(invalid()).toBeGreaterThan(0);
			expect(sentTo('postReceipt')).toEqual([]);
		});
		expect(document.body.textContent).toMatch(/batch/i);
	});

	it('a direct receipt (no order) adds items by search', async () => {
		hold(P.purchaseReceiptsDirect);
		open(ReceiptFormSheet);
		choose(document, 'supplier_id', SUP);
		await until(() =>
			expect(document.body.textContent).toContain('Leave empty to book goods in without an order')
		);
		await searchCombobox(comboboxTrigger('Add an item'), 'Cart');
		await pickStarting('Cough Syrup 100ml');
		await shown('[data-testid="receipt-lines"]', 'Not on an order');
	});
});

describe('supplier bill form', () => {
	const receipt = () =>
		fakeGoodsReceipt({
			supplier_id: SUP,
			number: 'GRN-8',
			lines: [
				fake(PurchaseReceiptLine, {
					line_no: 2,
					description: 'Syrup',
					batch_number: 'B7',
					received_qty: 10,
					billed_qty: 4,
					rate_paise: 500
				})
			]
		});

	it('billing a receipt starts with what is received and not yet billed, and sends the three-way match lines', async () => {
		const r = receipt();
		const { onCreated } = open(BillFormSheet, { receipt: r });
		expect(document.querySelector('[data-testid="bill-lines"]')!.textContent).toContain(
			'GRN-8 · Syrup · batch B7'
		);
		fill(document, 'invoice_no', 'INV-42');
		fill(document, 'invoice_total_rupees', '33.60');
		await submit('purchase-bill-form', () => expect(onCreated).toHaveBeenCalledWith('new-id'));
		const body = sentTo('postBill')[0] as Record<string, unknown>;
		expect(body).toMatchObject({
			supplier_id: SUP,
			invoice_no: 'INV-42',
			itc_eligible: true,
			invoice_total_paise: 3360
		});
		expect(body.lines).toEqual([{ grn_id: r.id, grn_line_no: 2, qty: 6, rate_paise: 500 }]);
	});

	it('the invoice number and total are needed', async () => {
		open(BillFormSheet, { receipt: receipt() });
		await submit('purchase-bill-form', () => {
			expect(invalid()).toBeGreaterThan(0);
			expect(sentTo('postBill')).toEqual([]);
		});
	});

	it('a total that does not match the lines is said on the total field', async () => {
		world.rejects.postBill = Object.assign(new ConflictError('x'), {
			code: 'invoice_total_mismatch'
		});
		open(BillFormSheet, { receipt: receipt() });
		fill(document, 'invoice_no', 'INV-43');
		fill(document, 'invoice_total_rupees', '1');
		await submit('purchase-bill-form', () => {
			expect(sentTo('postBill')).toHaveLength(1);
			expect(
				document.querySelector('[name="invoice_total_rupees"]')!.getAttribute('aria-invalid')
			).toBe('true');
		});
		expect(document.body.textContent).not.toContain('Enter the bill');
	});

	it('sends line discounts, header charges and TCS as typed; a charge without GST says so with null', async () => {
		const r = receipt();
		const { onCreated } = open(BillFormSheet, { receipt: r });
		fill(document, 'invoice_no', 'INV-44');
		fill(document, 'invoice_total_rupees', '40');
		const [line] = lineRows('bill-lines');
		typeInto(fieldByLabel(line!, 'Trade discount'), '10');
		typeInto(fieldByLabel(line!, 'Scheme discount'), '1.50');
		typeInto(fieldByLabel(line!, 'Cash discount'), '2');
		button(document.body, 'Add charge')!.click();
		button(document.body, 'Add charge')!.click();
		flushSync();
		const [freight, other] = lineRows('bill-charges');
		typeInto(fieldByLabel(freight!, 'Amount'), '5');
		for (const [row, value] of [
			[freight, '1800'],
			[other, 'other']
		] as const) {
			const select = [...row!.querySelectorAll<HTMLSelectElement>('select')].find((s) =>
				[...s.options].some((o) => o.value === value)
			)!;
			select.value = value;
			select.dispatchEvent(new Event('change', { bubbles: true }));
			flushSync();
		}
		typeInto(fieldByLabel(other!, 'Label'), 'Loading');
		typeInto(fieldByLabel(other!, 'Amount'), '2.25');
		fill(document, 'tcs_rupees', '0.03');
		await submit('purchase-bill-form', () => expect(onCreated).toHaveBeenCalled());
		const body = sentTo('postBill')[0] as Record<string, unknown>;
		expect(body.lines).toEqual([
			{
				grn_id: r.id,
				grn_line_no: 2,
				qty: 6,
				rate_paise: 500,
				trade_discount_bps: 1000,
				scheme_discount_paise: 150,
				cash_discount_bps: 200
			}
		]);
		expect(body.charges).toEqual([
			{ kind: 'freight', amount_paise: 500, gst_rate_bps: 1800 },
			{ kind: 'other', label: 'Loading', amount_paise: 225, gst_rate_bps: null }
		]);
		expect(body.tcs_paise).toBe(3);
	});

	it('a refused save leaves no money of its own beside the live totals', async () => {
		// a variable, not a literal: `computed` is a field of Go's body that ApiErrorBody does not name
		const body = {
			error: 'invoice_total_mismatch',
			computed: {
				lines_taxable_paise: 270000,
				discount_paise: 30000,
				charges_taxable_paise: 50000,
				charges_exempt_paise: 0,
				tax_paise: 57600,
				tcs_paise: 100,
				round_off_paise: -40,
				total_paise: 377660
			}
		};
		world.rejects.postBill = ApiError.fromResponse(new Response(null, { status: 422 }), body);
		open(BillFormSheet, { receipt: receipt() });
		expect(document.body.textContent).not.toContain('Taxable value');
		fill(document, 'invoice_no', 'INV-45');
		fill(document, 'invoice_total_rupees', '1');
		await submit('purchase-bill-form', () =>
			expect(
				document.querySelector('[name="invoice_total_rupees"]')!.getAttribute('aria-invalid')
			).toBe('true')
		);
		expect(document.querySelector('[data-testid="bill-computed"]')).toBeNull();
		expect(document.body.textContent).not.toContain('3,776.60');
		expect(document.body.textContent).not.toContain('come to');
	});

	it('the sheet does not say GST waits for the save', () => {
		open(BillFormSheet, { receipt: receipt() });
		expect(document.body.textContent).toContain('GST is worked out by head as you type.');
	});

	it("shows Go's totals before saving, each line matched on its receipt and line number", () => {
		const r = receipt();
		world.data.billPreview = {
			asked: 'earlier figures',
			preview: fakePurchaseBillPreview({
				lines: r.lines.map((l) =>
					fakePurchaseBillLine({
						grn_id: r.id,
						grn_line_no: l.line_no,
						taxable_paise: 123400,
						discount_paise: 0,
						cgst_paise: 0,
						sgst_paise: 0,
						igst_paise: 22212
					})
				),
				total_paise: 145600
			})
		};
		vi.useFakeTimers();
		try {
			open(BillFormSheet, { receipt: r });
			vi.advanceTimersByTime(500);
			flushSync();
			expect(lineRows('bill-lines')[0]!.textContent).toContain('1,234.00 · IGST ₹222.12');
			const totals = document.querySelector('[data-testid="bill-preview"]')!.textContent!;
			expect(totals).toContain('1,456.00');
			// the answer is not for what is on the form
			expect(totals).toContain('Out of date');
		} finally {
			vi.useRealTimers();
		}
	});

	it("Go's TCS refusal is said on the TCS field", async () => {
		world.rejects.postBill = ApiError.fromResponse(new Response(null, { status: 422 }), {
			error: 'validation_failed',
			errors: { tcs_paise: ['tcs_too_high'] }
		});
		open(BillFormSheet, { receipt: receipt() });
		fill(document, 'invoice_no', 'INV-46');
		fill(document, 'invoice_total_rupees', '33.60');
		fill(document, 'tcs_rupees', '9');
		await submit('purchase-bill-form', () => {
			expect(document.querySelector('[name="tcs_rupees"]')!.getAttribute('aria-invalid')).toBe(
				'true'
			);
		});
		expect(document.body.textContent).toContain('1%');
	});

	it('picking an unbilled receipt of the chosen supplier adds its lines once', async () => {
		const r = receipt();
		g.__receipt = r;
		world.data.unbilledReceipts = [{ id: r.id, number: 'GRN-8', supplier_ref: 'DC-1' }];
		open(BillFormSheet);
		choose(document, 'supplier_id', SUP);
		const pick = await until(() => {
			const found = [...document.querySelectorAll<HTMLSelectElement>('select')].find((s) =>
				[...s.options].some((x) => x.value === r.id)
			);
			if (!found) throw new Error('GRN-8 is not offered yet');
			return found;
		});
		pick.value = r.id;
		pick.dispatchEvent(new Event('change', { bubbles: true }));
		await until(() => expect(lineRows('bill-lines').length).toBe(1));
		pick.value = r.id;
		pick.dispatchEvent(new Event('change', { bubbles: true }));
		flushSync();
		expect(lineRows('bill-lines').length).toBe(1);
	});

	it('unbilled receipts that could not be read are not "nothing is waiting"', async () => {
		world.errors.unbilledReceipts = new ApiError(500, 'boom');
		open(BillFormSheet);
		choose(document, 'supplier_id', SUP);
		await until(() =>
			expect(document.body.textContent).toContain("Couldn't load goods waiting to be billed")
		);
		expect(document.body.textContent).not.toContain('Nothing is waiting to be billed');
	});

	it('a picked receipt that cannot be read is said, and adds no line', async () => {
		const r = receipt();
		g.__receiptError = new ApiError(500, 'boom');
		world.data.unbilledReceipts = [{ id: r.id, number: 'GRN-8', supplier_ref: 'DC-1' }];
		const said = vi.spyOn(toast, 'error');
		open(BillFormSheet);
		choose(document, 'supplier_id', SUP);
		await until(() => chooseOffered(r.id));
		await until(() => expect(said).toHaveBeenCalled());
		expect(lineRows('bill-lines').length).toBe(0);
	});
});

describe('a held bill entered again', () => {
	const held = () =>
		fakePurchaseBill({
			supplier_id: SUP,
			review: 'needs_review',
			invoice_no: 'INV-9',
			bill_date: '2026-12-01',
			total_paise: 3360,
			tcs_paise: 0,
			version: 4,
			charges: [],
			lines: [
				fake(PurchaseBillLine, {
					grn_line_no: 2,
					description: 'Syrup',
					qty: 6,
					rate_paise: 500,
					trade_discount_bps: 0,
					scheme_discount_paise: 0,
					cash_discount_bps: 0
				})
			]
		});

	it('opens as entered, keeps its lines and quantities, and sends the version that was read', async () => {
		const bill = held();
		open(BillFormSheet, { bill });
		const [line] = lineRows('bill-lines');
		expect(fieldByLabel(line!, 'Quantity billed').disabled).toBe(true);
		expect(button(line!, 'Remove')).toBeUndefined();
		typeInto(fieldByLabel(line!, "Supplier's rate"), '4.5');
		await submit('purchase-bill-form', () => expect(sentTo('reviseBill')).toHaveLength(1));
		expect(sentTo('reviseBill')[0]).toMatchObject({
			id: bill.id,
			body: {
				version: 4,
				supplier_id: SUP,
				invoice_no: 'INV-9',
				bill_date: '2026-12-01',
				invoice_total_paise: 3360,
				lines: [{ grn_id: bill.lines[0]!.grn_id, grn_line_no: 2, qty: 6, rate_paise: 450 }]
			}
		});
		expect(sentTo('postBill')).toEqual([]);
	});
});

describe('payment form', () => {
	const bill = () =>
		fakePurchaseBill({ supplier_id: SUP, outstanding_paise: 125000, number: 'PB-2', lines: [] });

	it('paying a bill starts with the amount owing, put against that bill, and sends paise', async () => {
		const b = bill();
		world.data.owingBills = [
			fakePayable({
				kind: 'bill',
				id: b.id,
				number: 'PB-2',
				invoice_no: 'INV-2',
				outstanding_paise: 125000,
				due_on: '2026-12-20'
			})
		];
		const onCreated = vi.fn();
		open(PaymentFormSheet, { bill: b, onCreated });
		expect((document.querySelector('[name="amount_rupees"]') as HTMLInputElement).value).toBe(
			'1250'
		);
		await submit('supplier-payment-form', () =>
			expect(onCreated).toHaveBeenCalledWith('new-id', [])
		);
		const body = sentTo('recordPayment')[0] as Record<string, unknown>;
		expect(body).toMatchObject({ supplier_id: SUP, amount_paise: 125000, method: 'neft' });
		expect(body.applications).toEqual([
			{ target_kind: 'bill', target_id: b.id, amount_paise: 125000 }
		]);
	});

	it("paying a bill whose supplier's bills are not read yet keeps the amount against that bill once they arrive (FWR-C1)", async () => {
		const b = bill();
		// the bill's detail never reads the supplier's payables: the read starts cold, as it does in the app
		world.data = reactiveProps<Record<string, unknown>>({});
		const { dialog } = open(PaymentFormSheet, { bill: b });
		expect(dialog.querySelector('[role="status"]')?.textContent).toContain('Loading');
		world.data.owingBills = [
			fakePayable({ kind: 'bill', id: b.id, number: 'PB-2', outstanding_paise: 125000 }),
			fakePayable({ id: '00000000-0000-4000-8000-0000000000b9', outstanding_paise: 9000 })
		];
		await until(() => {
			const [first, second] = lineRows('payment-allocations');
			expect(fieldByLabel(first!, 'Pay against this bill').value).toBe('1250');
			expect(fieldByLabel(second!, 'Pay against this bill').value).toBe('0');
		});
		await submit('supplier-payment-form', () => expect(sentTo('recordPayment')).toHaveLength(1));
		const body = sentTo('recordPayment')[0] as Record<string, unknown>;
		expect(body.applications).toEqual([
			{ target_kind: 'bill', target_id: b.id, amount_paise: 125000 }
		]);
	});

	it('a pre-filled bill that no longer owes, once the bills are read, drops its line (FWR-C1)', async () => {
		const b = bill();
		world.data = reactiveProps<Record<string, unknown>>({});
		const { dialog } = open(PaymentFormSheet, { bill: b });
		expect(dialog.querySelector('[role="status"]')?.textContent).toContain('Loading');
		world.data.owingBills = [
			fakePayable({ id: '00000000-0000-4000-8000-0000000000b9', outstanding_paise: 9000 })
		];
		await until(() => {
			const [only, ...rest] = lineRows('payment-allocations');
			expect(rest).toHaveLength(0);
			expect(fieldByLabel(only!, 'Pay against this bill').value).toBe('0');
		});
		await submit('supplier-payment-form', () => expect(sentTo('recordPayment')).toHaveLength(1));
		const body = sentTo('recordPayment')[0] as Record<string, unknown>;
		expect(body.applications).toEqual([]);
	});

	it('the supplier is fixed when paying a bill, and an amount is needed', async () => {
		open(PaymentFormSheet, { supplierId: SUP });
		expect(
			(document.querySelector('select[name="supplier_id"]') as HTMLSelectElement).disabled
		).toBe(true);
		await submit('supplier-payment-form', () => {
			expect(invalid()).toBeGreaterThan(0);
			expect(sentTo('recordPayment')).toEqual([]);
		});
	});

	it('"Settle oldest first" fills the amount against the earliest bills, the rest stays on account', async () => {
		world.data.owingBills = [
			fakePayable({
				kind: 'bill',
				id: '00000000-0000-4000-8000-0000000000b1',
				number: 'PB-1',
				invoice_no: 'A',
				outstanding_paise: 30000,
				due_on: '2026-12-20'
			}),
			fakePayable({
				kind: 'opening_bill',
				id: '00000000-0000-4000-8000-0000000000b2',
				number: 'PB-0',
				invoice_no: 'B',
				outstanding_paise: 20000,
				due_on: '2026-11-20'
			})
		];
		open(PaymentFormSheet, { supplierId: SUP });
		fill(document, 'amount_rupees', '250');
		button(document.body, 'Settle oldest first')!.click();
		await until(() => {
			expect(document.body.textContent).toContain('PB-0');
			// 250 against 200 (earlier) then 50 against 300: nothing is left over
			expect(document.querySelector('[data-testid="on-account"]')!.textContent).toContain('0.00');
		});
		await submit('supplier-payment-form', () => expect(sentTo('recordPayment')).toHaveLength(1));
		const body = sentTo('recordPayment')[0] as {
			applications: Array<{ target_kind: string; target_id: string; amount_paise: number }>;
		};
		// an opening bill (what was owed before LeadKart) is sent as an opening, a bill as a bill
		expect(body.applications).toEqual([
			{
				target_kind: 'bill',
				target_id: '00000000-0000-4000-8000-0000000000b1',
				amount_paise: 5000
			},
			{
				target_kind: 'opening',
				target_id: '00000000-0000-4000-8000-0000000000b2',
				amount_paise: 20000
			}
		]);
	});

	const B = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
	const owing = (n: number, paise: number) =>
		fakePayable({
			kind: 'bill',
			id: B(n),
			number: `PB-${n}`,
			outstanding_paise: paise,
			due_on: `2026-12-${String((n % 28) + 1).padStart(2, '0')}`
		});

	it('command id: the open sheet keeps its id until the payment is saved, then the next one gets a new id', async () => {
		world.data.owingBills = [owing(1, 30000)];
		world.rejects.recordPayment = new Error('answer lost');
		open(PaymentFormSheet, { supplierId: SUP });
		fill(document, 'amount_rupees', '100');
		await submit('supplier-payment-form', () => expect(sentTo('recordPayment')).toHaveLength(1));
		// the answer was lost: pressing again is the same command
		await drained();
		await submit('supplier-payment-form', () => expect(sentTo('recordPayment')).toHaveLength(2));
		const ids = world.commandIds.recordPayment!;
		expect(ids[1]).toBe(ids[0]);
		// changed while the sheet is open: still the same intent (Go refuses it if the first one was saved)
		fill(document, 'amount_rupees', '120');
		await drained();
		await submit('supplier-payment-form', () => expect(sentTo('recordPayment')).toHaveLength(3));
		expect(ids[2]).toBe(ids[1]);
		// that one is answered: the same form sent once more is the next payment
		delete world.rejects.recordPayment;
		await drained();
		await submit('supplier-payment-form', () => expect(sentTo('recordPayment')).toHaveLength(4));
		await drained();
		await submit('supplier-payment-form', () => expect(sentTo('recordPayment')).toHaveLength(5));
		expect(ids[3]).toBe(ids[2]);
		expect(ids[4]).not.toBe(ids[3]);
		expect(ids[0]).toMatch(/^[0-9a-f-]{36}$/);
	});

	it('more put against the bills than the amount paid is said by how much, and is not saved', async () => {
		world.data.owingBills = [owing(1, 30000)];
		open(PaymentFormSheet, { supplierId: SUP });
		fill(document, 'amount_rupees', '100');
		typeInto(fieldByLabel(document, 'Pay against this bill'), '250');
		await submit('supplier-payment-form', () => expect(invalid()).toBeGreaterThan(0));
		expect(document.body.textContent).toContain('Beyond the amount');
		expect(document.querySelector('[data-testid="on-account"]')!.textContent).toContain('150.00');
		expect(sentTo('recordPayment')).toEqual([]);
	});

	it('a line put beyond what its bill owes says so before anything is sent', async () => {
		world.data.owingBills = [owing(1, 30000)];
		open(PaymentFormSheet, { supplierId: SUP });
		fill(document, 'amount_rupees', '500');
		typeInto(fieldByLabel(document, 'Pay against this bill'), '400');
		await until(() =>
			expect(document.querySelector('[data-testid="payment-allocations"]')?.textContent).toContain(
				'more than the bill still owes'
			)
		);
		expect(sentTo('recordPayment')).toEqual([]);
	});

	it('a refetch keeps what was typed and says which bill was settled meanwhile', async () => {
		world.data = reactiveProps<Record<string, unknown>>({
			owingBills: [owing(1, 30000), owing(2, 20000)]
		});
		open(PaymentFormSheet, { supplierId: SUP });
		fill(document, 'amount_rupees', '300');
		const [first, second] = lineRows('payment-allocations');
		typeInto(fieldByLabel(first!, 'Pay against this bill'), '100');
		typeInto(fieldByLabel(second!, 'Pay against this bill'), '80');
		world.data.owingBills = [owing(2, 20000)];
		await until(() => {
			expect(lineRows('payment-allocations')).toHaveLength(1);
			expect(document.body.textContent).toContain(
				'1 bill was settled meanwhile and is no longer listed.'
			);
		});
		expect(fieldByLabel(lineRows('payment-allocations')[0]!, 'Pay against this bill').value).toBe(
			'80'
		);
	});

	it('settles at most 100 bills and says so', async () => {
		world.data.owingBills = Array.from({ length: 101 }, (_, i) => owing(i + 1, 1000));
		open(PaymentFormSheet, { supplierId: SUP });
		fill(document, 'amount_rupees', '1010');
		button(document.body, 'Settle oldest first')!.click();
		await until(() => {
			expect(document.body.textContent).toContain(
				'100 bills at a time. Save, then apply the rest.'
			);
			expect(document.querySelector('[data-testid="on-account"]')!.textContent).toContain('10.00');
		});
		await submit('supplier-payment-form', () => expect(sentTo('recordPayment')).toHaveLength(1));
		expect((sentTo('recordPayment')[0] as { applications: unknown[] }).applications).toHaveLength(
			100
		);
	});

	it('a supplier with nothing owing says the payment will wait on account', () => {
		world.data.owingBills = [];
		open(PaymentFormSheet, { supplierId: SUP });
		expect(document.body.textContent).toContain('No bill is owing to this supplier');
	});

	it('Go warning of a cash payment over the limit reaches the caller with the id', async () => {
		world.answers.recordPayment = { id: 'p9', number: 'SP-9', warnings: ['cash_over_limit'] };
		const onCreated = vi.fn();
		open(PaymentFormSheet, { supplierId: SUP, onCreated });
		fill(document, 'amount_rupees', '500');
		await submit('supplier-payment-form', () =>
			expect(onCreated).toHaveBeenCalledWith('p9', ['cash_over_limit'])
		);
	});
});

describe('return to supplier form', () => {
	const bill = () => fakePurchaseBill({ supplier_id: SUP, number: 'PB-2', lines: [] });

	it('a return of stock needs a batch held back, so it cannot be sent empty', async () => {
		open(DebitNoteFormSheet, { bill: bill() });
		await submit('debit-note-form', () => {
			expect(invalid()).toBeGreaterThan(0);
			expect(sentTo('issueDebitNote')).toEqual([]);
		});
	});

	it('a stock return takes a medicine from a batch with units held back, and sends only its product, batch and quantity (Go stamps the rest)', async () => {
		const BATCH = '00000000-0000-4000-8000-0000000000e1';
		g.__batches = [fakeBatch({ id: BATCH, batch_number: 'B-77', quantity_quarantined: 6 })];
		const b = bill();
		const { onCreated } = open(DebitNoteFormSheet, { bill: b });
		await searchCombobox(comboboxTrigger('Medicine to return'), 'Cough');
		await pickStarting('Cough Syrup 100ml');
		// Go is asked for the medicine's batches with units held back, so none is lost past a page of all of them
		await until(() => {
			const offered = [...document.querySelectorAll('option')].map(
				(o) => o.textContent?.trim() ?? ''
			);
			expect(offered.some((t) => t.startsWith('B-77') && t.includes('6 held back'))).toBe(true);
			expect(g.__batchReads[0]).toMatchObject({ product_id: ITEM, status: 'quarantined' });
		});
		chooseOffered(BATCH);
		const lines = await shown('[data-testid="return-lines"]', 'Cough Syrup 100ml · batch B-77');
		expect(lines.textContent).toContain('6 held back');
		// the same batch again adds nothing
		expect(lineRows('return-lines').length).toBe(1);
		await submit('debit-note-form', () => expect(onCreated).toHaveBeenCalledWith('new-id'));
		const body = sentTo('issueDebitNote')[0] as {
			reason: string;
			lines: Array<Record<string, unknown>>;
		};
		expect(body.reason).toBe('expired');
		expect(body.lines).toEqual([{ product_id: ITEM, batch_id: BATCH, qty: 1 }]);
	});

	it('more than the batch holds back cannot be returned', async () => {
		const BATCH = '00000000-0000-4000-8000-0000000000e1';
		g.__batches = [fakeBatch({ id: BATCH, batch_number: 'B-77', quantity_quarantined: 3 })];
		open(DebitNoteFormSheet, { bill: bill() });
		await searchCombobox(comboboxTrigger('Medicine to return'), 'Cough');
		await pickStarting('Cough Syrup 100ml');
		await until(() => chooseOffered(BATCH));
		const lines = await shown('[data-testid="return-lines"]', 'batch B-77');
		typeInto(fieldByLabel(lines, 'Quantity returned'), '9');
		await submit('debit-note-form', () => {
			expect(invalid()).toBeGreaterThan(0);
			expect(sentTo('issueDebitNote')).toEqual([]);
		});
	});

	it('while a medicine’s batches load it says so, and says nothing about units held back yet', async () => {
		g.__batches = undefined;
		g.__batchesPending = true;
		open(DebitNoteFormSheet, { bill: bill() });
		await searchCombobox(comboboxTrigger('Medicine to return'), 'Cough');
		await pickStarting('Cough Syrup 100ml');
		await until(() => expect(document.body.textContent).toContain('Loading batches'));
		expect(document.body.textContent).not.toContain('Only units held back');
	});

	it('batches that could not be read are not "no units are held back"', async () => {
		g.__batches = undefined;
		g.__batchesError = new ApiError(500, 'boom');
		open(DebitNoteFormSheet, { bill: bill() });
		await searchCombobox(comboboxTrigger('Medicine to return'), 'Cough');
		await pickStarting('Cough Syrup 100ml');
		await until(() =>
			expect(document.body.textContent).toContain("Couldn't load batches held back")
		);
		expect(document.body.textContent).not.toContain('No units are held back');
		expect(document.body.textContent).not.toContain('Only units held back');
	});

	// Go walks its batch index under a budget, so a page of the held-back batches can be empty with more to come
	it('a held-back batch past an empty first page is still offered', async () => {
		g.__registerPages = [
			{ items: [], has_more: true, next_cursor: 'p2' },
			{ items: [fakeBatch({ batch_number: 'B-9', quantity_quarantined: 2 })], has_more: false }
		];
		open(DebitNoteFormSheet, { bill: bill() });
		await searchCombobox(comboboxTrigger('Medicine to return'), 'Cough');
		await pickStarting('Cough Syrup 100ml');
		await until(() => expect(g.__batchRead).toBeDefined());
		await expect(g.__batchRead).resolves.toMatchObject([{ batch_number: 'B-9' }]);
		expect(g.__batchReads[1]).toMatchObject({ cursor: 'p2' });
	});

	it('a medicine with nothing held back says where to hold units back', async () => {
		g.__batches = [];
		open(DebitNoteFormSheet, { bill: bill() });
		await searchCombobox(comboboxTrigger('Medicine to return'), 'Cough');
		await pickStarting('Cough Syrup 100ml');
		await until(() => {
			expect(document.body.textContent).toContain('Only units held back in Stock can be sent back');
			expect(document.querySelector('a[href*="/inventory/medicines/"]')).not.toBeNull();
		});
	});

	const billWithLines = () => {
		const b = fakePurchaseBill({
			supplier_id: SUP,
			number: 'PB-2',
			lines: [
				fake(PurchaseBillLine, { description: 'Caps', qty: 10, rate_paise: 4000 }),
				fake(PurchaseBillLine, { description: 'Syrup', qty: 5, rate_paise: 900 })
			]
		});
		world.data.bill = b;
		return b;
	};

	it('a short-supply note names a line of its bill and the quantity short; Go stamps the rate, HSN and GST', async () => {
		const b = billWithLines();
		const { onCreated } = open(DebitNoteFormSheet, { bill: b });
		choose(document, 'reason', 'short');
		await until(() => addOffered('2'));
		const lines = await shown('[data-testid="return-lines"]', 'Line 2 · Syrup');
		expect(lines.textContent).toContain('5 billed');
		typeInto(fieldByLabel(lines, 'Quantity short'), '3');
		await submit('debit-note-form', () => expect(onCreated).toHaveBeenCalledWith('new-id'));
		const body = sentTo('issueDebitNote')[0] as {
			reason: string;
			bill_id: string;
			lines: Array<Record<string, unknown>>;
		};
		expect(body).toMatchObject({ supplier_id: SUP, bill_id: b.id, reason: 'short' });
		expect(body.lines).toEqual([{ bill_line_no: 2, qty: 3 }]);
	});

	it('a rate-difference line needs the difference per unit, sent in paise', async () => {
		billWithLines();
		open(DebitNoteFormSheet, { bill: world.data.bill });
		choose(document, 'reason', 'rate_difference');
		await until(() => addOffered('1'));
		const lines = await shown('[data-testid="return-lines"]', 'Line 1');
		await submit('debit-note-form', () => {
			expect(invalid()).toBeGreaterThan(0);
			expect(sentTo('issueDebitNote')).toEqual([]);
		});
		typeInto(fieldByLabel(lines, 'Difference per unit'), '2.5');
		await until(() => expect(document.body.textContent).toContain('Difference before GST'));
		await submit('debit-note-form', () => expect(sentTo('issueDebitNote')).toHaveLength(1));
		const body = sentTo('issueDebitNote')[0] as { lines: Array<Record<string, unknown>> };
		expect(body.lines).toEqual([{ bill_line_no: 1, qty: 1, rate_paise: 250 }]);
	});

	it('changing the reason between a stock return and a bill-line note starts the lines again', async () => {
		billWithLines();
		open(DebitNoteFormSheet, { bill: world.data.bill });
		choose(document, 'reason', 'short');
		await until(() => addOffered('1'));
		await until(() => expect(lineRows('return-lines').length).toBe(1));
		choose(document, 'reason', 'damaged');
		await until(() => expect(lineRows('return-lines').length).toBe(0));
		// short -> rate difference both name bill lines: nothing is lost
		choose(document, 'reason', 'short');
		await until(() => addOffered('1'));
		await until(() => expect(lineRows('return-lines').length).toBe(1));
		choose(document, 'reason', 'rate_difference');
		flushSync();
		expect(lineRows('return-lines').length).toBe(1);
	});

	it('a supplier’s bills that could not be read are said, not offered as none', async () => {
		world.errors.billsOfSupplier = new ApiError(500, 'boom');
		open(DebitNoteFormSheet);
		choose(document, 'supplier_id', SUP);
		await until(() =>
			expect(document.body.textContent).toContain("Couldn't load this supplier's bills")
		);
		expect(document.querySelector('select[name="bill_id"]')).toBeNull();
	});

	it('a chosen bill whose lines could not be read is said, not offered as having none', async () => {
		world.errors.bill = new ApiError(500, 'boom');
		open(DebitNoteFormSheet, { bill: fakePurchaseBill({ supplier_id: SUP, lines: [] }) });
		choose(document, 'reason', 'short');
		await until(() =>
			expect(document.body.textContent).toContain("Couldn't load the bill's lines")
		);
	});

	it('without a bill the supplier can be chosen, and its bills are offered as the one the goods came on', async () => {
		world.data.billsOfSupplier = [
			{ id: '00000000-0000-4000-8000-0000000000b3', number: 'PB-7', invoice_no: 'INV-7' }
		];
		open(DebitNoteFormSheet);
		expect(document.querySelector('select[name="supplier_id"]')).not.toBeNull();
		choose(document, 'supplier_id', SUP);
		await until(() =>
			expect(
				[...document.querySelectorAll('option')].some((o) =>
					o.textContent?.includes('PB-7 · invoice INV-7')
				)
			).toBe(true)
		);
	});
});

describe('job-work challan form', () => {
	it('needs a job worker and at least one line of material', async () => {
		open(ChallanFormSheet);
		await submit('job-work-challan-form', () => {
			expect(invalid()).toBeGreaterThan(0);
			expect(sentTo('sendChallan')).toEqual([]);
		});
	});

	it('sends a packing material to the worker with its value in paise', async () => {
		const { onCreated } = open(ChallanFormSheet);
		choose(document, 'supplier_id', SUP);
		await searchCombobox(comboboxTrigger(), 'Cart');
		await pickStarting('Carton 5ply');
		const lines = await shown('[data-testid="challan-lines"]', 'Carton 5ply');
		typeInto(fieldByLabel(lines, 'Quantity sent'), '20');
		typeInto(fieldByLabel(lines, 'Value of the goods'), '1500.50');
		await submit('job-work-challan-form', () => expect(onCreated).toHaveBeenCalledWith('new-id'));
		const body = sentTo('sendChallan')[0] as {
			job_worker_id: string;
			lines: Array<Record<string, unknown>>;
		};
		expect(body.job_worker_id).toBe(SUP);
		expect(body.lines).toEqual([{ material_id: ITEM, qty_sent: 20, value_paise: 150050 }]);
	});

	it('more material than is in stock is said when Go refuses', async () => {
		world.rejects.sendChallan = new ConflictError('stock');
		open(ChallanFormSheet);
		choose(document, 'supplier_id', SUP);
		await searchCombobox(comboboxTrigger(), 'Cart');
		await pickStarting('Carton 5ply');
		await shown('[data-testid="challan-lines"]', 'Carton 5ply');
		await submit('job-work-challan-form', () =>
			expect(document.body.textContent).toContain(
				'More material is being sent than you hold in stock.'
			)
		);
	});
});

// lane LN (BFF 5ac): Go refuses a challan to a worker without a state (422 missing_field), naming the supplier
describe('job-work challan refused for a missing field', () => {
	it('names the worker and what to fill', () => {
		world.errors.sendChallan = ApiError.fromResponse(new Response(null, { status: 422 }), {
			error: 'missing_field',
			missing: {
				kind: 'supplier',
				record_id: SUP,
				record_name: 'Alpha Labs',
				field: 'state',
				action: 'purchasing'
			}
		});
		open(ChallanFormSheet);
		const note = document.querySelector('[data-testid="missing-field"]');
		expect(note?.textContent).toContain('Alpha Labs');
		expect(note?.textContent).toContain('state');
	});
});

describe('job-work receipt form', () => {
	it('starts with each line still out returned in full, and sends the receipt against the challan', async () => {
		const c = fakeChallan({
			lines: [
				fake(PurchaseChallanLine, { line_no: 1, description: 'Foil', balance: 4 }),
				fake(PurchaseChallanLine, { line_no: 2, description: 'Done', balance: 0 })
			]
		});
		open(ChallanReceiptFormSheet, { challan: c });
		const rows = lineRows('challan-receipt-lines');
		expect(rows.length).toBe(1);
		expect(rows[0]!.textContent).toContain('Foil');
		fill(document, 'fg_description', 'Tablets');
		fill(document, 'fg_qty', '90');
		await submit('job-work-receipt-form', () =>
			expect(sentTo('receiveChallan')).toEqual([
				{
					id: c.id,
					body: expect.objectContaining({
						fg_description: 'Tablets',
						fg_qty: 90,
						lines: [{ line_no: 1, qty_returned: 4, qty_consumed: 0 }]
					})
				}
			])
		);
	});

	it('a cleared quantity of goods back is sent as none', async () => {
		const c = fakeChallan({
			lines: [fake(PurchaseChallanLine, { line_no: 1, description: 'Foil', balance: 4 })]
		});
		open(ChallanReceiptFormSheet, { challan: c });
		fill(document, 'challan_ref', 'W-3');
		fill(document, 'fg_qty', '90');
		fill(document, 'fg_qty', '');
		await submit('job-work-receipt-form', () =>
			expect(sentTo('receiveChallan')).toEqual([
				{ id: c.id, body: expect.objectContaining({ fg_qty: 0 }) }
			])
		);
	});
});

describe('what a form does with less than it asked for', () => {
	it('a supplier’s state is picked by name from the one GST state list (FWR-M9)', () => {
		open(SupplierFormSheet);
		const select = document.querySelector<HTMLSelectElement>('select[name="state_code"]');
		expect(select).not.toBeNull();
		expect([...select!.options].find((o) => o.value === '27')?.textContent?.trim()).toBe(
			'Maharashtra'
		);
	});

	it('a supplier’s GSTIN fills a blank state code from its first two digits, never one already typed', () => {
		open(SupplierFormSheet);
		const state = () => (document.querySelector('[name="state_code"]') as HTMLInputElement).value;
		fill(document, 'gstin', '27AAAAA0000A1Z5');
		expect(state()).toBe('27');
		choose(document, 'state_code', '29');
		fill(document, 'gstin', '24AAAAA0000A1Z5');
		expect(state()).toBe('29');
	});

	it('a supplier saved by someone who may not read it back (204) opens nothing; cleared terms are none', async () => {
		world.answers.createSupplier = null;
		const { onCreated, onOpenChange } = open(SupplierFormSheet);
		fill(document, 'name', 'Alpha Labs');
		choose(document, 'state_code', '27');
		fill(document, 'payment_terms_days', '');
		await submit('supplier-form', () => expect(onOpenChange).toHaveBeenCalledWith(false));
		expect(sentTo('createSupplier')[0]).toMatchObject({ payment_terms_days: 0 });
		expect(onCreated).not.toHaveBeenCalled();
	});

	it('a material saved without a read back opens nothing; a cleared reorder level is none', async () => {
		world.answers.createMaterial = null;
		const { onCreated, onOpenChange } = open(MaterialFormSheet);
		fill(document, 'name', 'Foil');
		fill(document, 'reorder_level', '');
		await submit('material-form', () => expect(onOpenChange).toHaveBeenCalledWith(false));
		expect(sentTo('createMaterial')[0]).toMatchObject({ reorder_level: 0 });
		expect(onCreated).not.toHaveBeenCalled();
	});

	it('a challan takes a material once, and one sent without a read back opens nothing', async () => {
		world.answers.sendChallan = null;
		const { onCreated, onOpenChange } = open(ChallanFormSheet);
		choose(document, 'supplier_id', SUP);
		await searchCombobox(comboboxTrigger(), 'Cart');
		await pickStarting('Carton 5ply');
		await shown('[data-testid="challan-lines"]', 'Carton 5ply');
		await searchCombobox(comboboxTrigger(), 'Cart');
		await pickStarting('Carton 5ply');
		expect(lineRows('challan-lines').length).toBe(1);
		await submit('job-work-challan-form', () => expect(onOpenChange).toHaveBeenCalledWith(false));
		expect(sentTo('sendChallan')).toHaveLength(1);
		expect(onCreated).not.toHaveBeenCalled();
	});

	it('the supplier list says it is loading, and keeps an inactive supplier that is the current one', () => {
		world.data.supplierOptions = undefined;
		open(PaymentFormSheet);
		expect(document.querySelector('select[name="supplier_id"]')?.textContent).toContain(
			'Loading suppliers'
		);
		cleanup();
		world.data.supplierOptions = {
			truncated: false,
			items: [
				{ id: SUP, name: 'Alpha Labs', kind: 'manufacturer', is_active: true },
				{ id: GONE, name: 'Gone Ltd', kind: 'other', is_active: false }
			]
		};
		open(PaymentFormSheet, { supplierId: GONE });
		const offered = document.querySelector('select[name="supplier_id"]')!.textContent;
		expect(offered).toContain('Gone Ltd');
		cleanup();
		open(PaymentFormSheet, { supplierId: SUP });
		expect(document.querySelector('select[name="supplier_id"]')!.textContent).not.toContain(
			'Gone Ltd'
		);
	});

	it('an order line can be a packing material or a medicine, and the search says which', () => {
		open(OrderFormSheet);
		chooseOffered('material');
		expect(document.body.innerHTML).toContain('Search packing material');
		chooseOffered('product');
		expect(document.body.innerHTML).toContain('Search by name or SKU');
	});

	it('money allocated beyond the payment is said as such; a bill no longer owing reads as a bill', async () => {
		world.data.owingBills = [
			fakePayable({
				id: '00000000-0000-4000-8000-0000000000b1',
				number: 'PB-1',
				invoice_no: 'A',
				outstanding_paise: 30000,
				due_on: '2026-12-20'
			})
		];
		open(PaymentFormSheet, { supplierId: SUP });
		fill(document, 'amount_rupees', '100');
		typeInto(fieldByLabel(document, 'Pay against this bill'), '250');
		await until(() => {
			expect(document.body.textContent).toContain('Beyond the amount');
			expect(document.querySelector('[data-testid="on-account"]')!.textContent).toContain('150.00');
		});
	});

	it('a payment refused for a bill it pays beyond what it owes says so under the bills', async () => {
		world.data.owingBills = [
			fakePayable({ id: '00000000-0000-4000-8000-0000000000b1', outstanding_paise: 30000 })
		];
		world.rejects.recordPayment = Object.assign(new ConflictError('x'), {
			code: 'exceeds_outstanding'
		});
		open(PaymentFormSheet, { supplierId: SUP });
		fill(document, 'amount_rupees', '500');
		typeInto(fieldByLabel(document, 'Pay against this bill'), '400');
		await submit('supplier-payment-form', () =>
			expect(document.querySelector('[data-testid="payment-allocations"]')?.textContent).toContain(
				'more than the bill still owes'
			)
		);
		expect(sentTo('recordPayment')).toHaveLength(1);
		expect(document.querySelector('[data-form-error]')).toBeNull();
	});

	it('before the bills owing are read it shows them loading, never that no bill is owing', () => {
		world.data.owingBills = undefined;
		const { dialog } = open(PaymentFormSheet, {
			supplierId: SUP
		});
		expect(lineRows('payment-allocations')).toHaveLength(0);
		expect(dialog.querySelector('[role="status"]')?.textContent).toContain('Loading');
		expect(dialog.textContent).not.toContain('No bill is owing');
	});

	it('bills that could not be read say so with a retry, never that no bill is owing', () => {
		world.errors.owingBills = new Error('network');
		const { dialog } = open(PaymentFormSheet, {
			supplierId: SUP
		});
		expect(dialog.textContent).not.toContain('No bill is owing');
		expect(button(dialog, 'Try again')).toBeTruthy();
	});
});
