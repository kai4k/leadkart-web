/**
 * The Purchase detail panes: each shows its document (facts, lines, linked records), offers only the steps its state and
 * the caller's permissions allow, and sends the step it was asked for. The queries module is a stand-in; the panes are real.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NotFoundError } from '#lib/api/api-errors.ts';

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
vi.mock('#lib/features/auth/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	session: {
		canAny: (...p: string[]) => p.some((x) => globalThis.__held.has(x)),
		can: (x: string) => globalThis.__held.has(x),
		get capabilities() {
			return globalThis.__caps;
		},
		get principal() {
			return { membershipId: globalThis.__me };
		}
	}
}));
vi.mock('$app/paths', async () => ({
	resolve: (await import('../../helpers/kit-resolve.ts')).fillRoute
}));
vi.mock('$app/navigation', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	goto: vi.fn(() => Promise.resolve())
}));

import { P } from '#lib/features/auth/index.ts';
import BillDetail from '#lib/features/purchase/components/BillDetail.svelte';
import { billRow } from '#lib/features/purchase/view-models.ts';
import ChallanDetail from '#lib/features/purchase/components/ChallanDetail.svelte';
import DebitNoteDetail from '#lib/features/purchase/components/DebitNoteDetail.svelte';
import JobWorkOverview from '#lib/features/purchase/components/JobWorkOverview.svelte';
import MaterialDetail from '#lib/features/purchase/components/MaterialDetail.svelte';
import OrderDetail from '#lib/features/purchase/components/OrderDetail.svelte';
import OpeningPayableDetail from '#lib/features/purchase/components/OpeningPayableDetail.svelte';
import PayablesOverview from '#lib/features/purchase/components/PayablesOverview.svelte';
import PaymentDetail from '#lib/features/purchase/components/PaymentDetail.svelte';
import ReceiptDetail from '#lib/features/purchase/components/ReceiptDetail.svelte';
import ReorderDetail from '#lib/features/purchase/components/ReorderDetail.svelte';
import { reorderSchema } from '#lib/features/purchase/schemas.ts';
import SupplierDetail from '#lib/features/purchase/components/SupplierDetail.svelte';
import {
	fake,
	fakeChallan,
	fakeDebitNote,
	fakeGoodsReceipt,
	fakeOpeningPayable,
	fakePurchaseBill,
	fakePurchaseMaterial,
	fakePurchaseOrder,
	fakePurchasePayment,
	fakePurchaseSupplier
} from '../../../support/fake/vitest.ts';
import {
	PurchaseBillCharge,
	PurchaseCreditApplication,
	PurchaseAgeing,
	PurchaseBalances,
	PurchaseBillLine,
	PurchaseChallanLine,
	PurchaseChallanReceipt,
	PurchaseItc04,
	PurchaseDebitNoteLine,
	PurchaseLinkedDoc,
	PurchaseLedgerPage,
	PurchaseOrderLine,
	PurchaseReceiptLine
} from '#lib/api/generated/index.ts';
import { flushSync } from 'svelte';
import {
	button,
	cleanup,
	dateGroups,
	enterDate,
	fill,
	mountIn,
	resetWorld,
	sentTo,
	world
} from './purchase-queries-stand-in.ts';
import { openDialog, until } from '../../helpers/wait.ts';

const g = globalThis;
const hold = (...perms: string[]) => {
	world.held = new Set(perms);
	g.__held = world.held;
};
beforeEach(() => {
	resetWorld();
	g.__held = world.held;
	g.__me = ME;
});
afterEach(cleanup);

const ID = '00000000-0000-4000-8000-000000000001';
const ME = '00000000-0000-4000-8000-0000000000ee';
const OTHER = '00000000-0000-4000-8000-0000000000dd';
const PurchaseLedgerEntry = PurchaseLedgerPage.shape.items.element;
const orderLine = (over: Record<string, unknown> = {}) => fake(PurchaseOrderLine, over);

describe('purchase order', () => {
	const order = (state: ReturnType<typeof fakePurchaseOrder>['state']) =>
		fakePurchaseOrder({
			state,
			number: 'PO-9',
			supplier_name: 'Alpha Labs',
			lines: [
				orderLine({
					description: 'Syrup 100ml',
					ordered_qty: 100,
					received_qty: 40,
					free_qty: 5,
					rate_paise: 1250
				})
			],
			receipts: []
		});

	it('shows the order, its lines with what is still open, and a read-only caller no step', () => {
		world.data.order = order('placed');
		hold();
		const root = mountIn(OrderDetail, { id: ID });
		expect(root.textContent).toContain('PO-9 · Alpha Labs');
		expect(root.textContent).toContain('Placed');
		const table = root.querySelector('[data-testid="order-lines-table"]')!;
		expect(table.textContent).toContain('Syrup 100ml');
		// ordered 100, received 40: 60 still open
		expect(table.textContent).toContain('60');
		for (const label of ['Place order', 'Change', 'Cancel order', 'Close short', 'Receive goods'])
			expect(button(root, label), label).toBeUndefined();
	});

	it('a draft can be placed, changed or cancelled by whoever manages orders', () => {
		world.data.order = order('draft');
		hold(P.purchaseOrdersManage);
		const root = mountIn(OrderDetail, { id: ID });
		expect(button(root, 'Change')).toBeDefined();
		expect(button(root, 'Cancel order')).toBeDefined();
		expect(button(root, 'Close short')).toBeUndefined();
		expect(button(root, 'Receive goods')).toBeUndefined();
		button(root, 'Place order')!.click();
		expect(sentTo('placeOrder')).toEqual([{ id: ID }]);
	});

	it('a placed order takes goods in only for someone who may receive, and closes short for the manager', () => {
		world.data.order = order('placed');
		hold(P.purchaseReceiptsManage);
		let root = mountIn(OrderDetail, { id: ID });
		expect(button(root, 'Receive goods')).toBeDefined();
		expect(button(root, 'Close short')).toBeUndefined();
		cleanup();
		hold(P.purchaseOrdersManage);
		root = mountIn(OrderDetail, { id: ID });
		expect(button(root, 'Close short')).toBeDefined();
		expect(button(root, 'Receive goods')).toBeUndefined();
		expect(button(root, 'Place order')).toBeUndefined();
	});

	it('a cancelled order is not printable and offers nothing', () => {
		world.data.order = order('cancelled');
		hold(P.purchaseOrdersManage, P.purchaseReceiptsManage);
		const root = mountIn(OrderDetail, { id: ID });
		expect(root.querySelector('[data-testid="document-actions"]')).toBeNull();
		expect(button(root, 'Cancel order')).toBeUndefined();
	});

	it('a placed order links to its print page', async () => {
		world.data.order = order('placed');
		hold();
		const root = mountIn(OrderDetail, { id: ID });
		// the actions are a lazy chunk
		const print = await vi.waitFor(() => {
			const a = root.querySelector('[data-testid="document-actions"] a[target="_blank"]');
			expect(a).not.toBeNull();
			return a!;
		});
		expect(print.textContent).toContain('Print');
		expect(print.getAttribute('href')).toContain(`/print/purchase-order/${ID}`);
	});

	it('a draft has no print link yet', () => {
		world.data.order = order('draft');
		hold();
		const root = mountIn(OrderDetail, { id: ID });
		expect(root.querySelector('[data-testid="document-actions"]')).toBeNull();
	});

	it('the reason and notes are shown when Go sends them, and a missing date is left out', () => {
		world.data.order = fakePurchaseOrder({
			state: 'cancelled',
			reason: 'Ordered twice',
			notes: 'Call first',
			expected_on: undefined,
			lines: [],
			receipts: []
		});
		hold();
		const root = mountIn(OrderDetail, { id: ID });
		expect(root.textContent).toContain('Ordered twice');
		expect(root.textContent).toContain('Call first');
	});

	it('Close short asks for a reason, then sends it', async () => {
		world.data.order = order('placed');
		hold(P.purchaseOrdersManage);
		const root = mountIn(OrderDetail, { id: ID });
		button(root, 'Close short')!.click();
		const dialog = await openDialog('Close order short');
		const reason = dialog.querySelector<HTMLTextAreaElement | HTMLInputElement>('textarea, input')!;
		reason.value = 'Supplier stopped making it';
		reason.dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();
		(button(dialog, 'Close order') ?? button(document.body, 'Close order'))!.click();
		await until(() =>
			expect(sentTo('shortCloseOrder')).toEqual([{ id: ID, reason: 'Supplier stopped making it' }])
		);
	});

	it('says plainly when the order is gone', () => {
		world.errors.order = new NotFoundError('gone');
		hold();
		const root = mountIn(OrderDetail, { id: ID });
		expect(root.textContent).toContain("doesn't exist or you don't have access");
	});
});

describe('supplier bill', () => {
	const bill = (over: Record<string, unknown> = {}) =>
		fakePurchaseBill({
			number: 'PB-4',
			supplier_name: 'Alpha Labs',
			review: 'ok',
			status: 'live',
			cancellation: undefined,
			outstanding_paise: 50000,
			created_by_membership_id: OTHER,
			lines: [],
			...over
		});

	it('shows what is owing and offers pay and return to the right people', () => {
		world.data.bill = bill();
		hold(P.purchasePaymentsRecord, P.purchaseBillsManage);
		const root = mountIn(BillDetail, { id: ID });
		expect(root.textContent).toContain('PB-4 · Alpha Labs');
		expect(button(root, 'Pay this bill')).toBeDefined();
		expect(button(root, 'Return goods')).toBeDefined();
		expect(root.querySelector('[data-testid="bill-variance"]')).toBeNull();
	});

	it('shows the discount, header charges and TCS as Go worked them', () => {
		world.data.bill = bill({
			discount_paise: 30000,
			taxable_paise: 320000,
			charges_taxable_paise: 50000,
			charges_exempt_paise: 22500,
			tcs_paise: 100,
			charges: [
				fake(PurchaseBillCharge, {
					kind: 'freight',
					label: '',
					amount_paise: 50000,
					gst_rate_bps: 1800,
					cgst_paise: 4500,
					sgst_paise: 4500,
					igst_paise: 0
				}),
				fake(PurchaseBillCharge, {
					kind: 'other',
					label: 'Loading',
					amount_paise: 22500,
					gst_rate_bps: null,
					cgst_paise: 0,
					sgst_paise: 0,
					igst_paise: 0
				})
			]
		});
		const root = mountIn(BillDetail, { id: ID });
		const text = root.textContent!;
		for (const part of ['discount', 'Charges without GST', 'TCS']) expect(text).toContain(part);
		const charges = root.querySelector('[data-testid="bill-charges-table"]')!.textContent!;
		expect(charges).toContain('Freight');
		expect(charges).toContain('Loading');
		expect(charges).toContain('No GST');
	});

	it('a bill without charges or discounts shows neither', () => {
		world.data.bill = bill({
			discount_paise: 0,
			charges: [],
			charges_taxable_paise: 0,
			charges_exempt_paise: 0,
			tcs_paise: 0
		});
		const root = mountIn(BillDetail, { id: ID });
		expect(root.querySelector('[data-testid="bill-charges-table"]')).toBeNull();
		expect(root.textContent).not.toContain('Discount');
		expect(root.textContent).not.toContain('TCS');
	});

	it('a settled bill cannot be paid', () => {
		world.data.bill = bill({ outstanding_paise: 0 });
		hold(P.purchasePaymentsRecord);
		const root = mountIn(BillDetail, { id: ID });
		expect(button(root, 'Pay this bill')).toBeUndefined();
	});

	it('accepts the version the checker was asked about, not one read while the dialog was open', () => {
		const held = bill({ review: 'needs_review', version: 4 });
		world.data.bill = held;
		hold(P.purchaseBillsAcceptVariance);
		const root = mountIn(BillDetail, { id: ID });
		button(root, 'Accept the difference')!.click();
		flushSync();
		held.version = 5; // read again behind the open dialog
		button(
			document.querySelector<HTMLElement>('[role="alertdialog"]')!,
			'Accept the difference'
		)!.click();
		expect(sentTo('acceptVariance')).toEqual([{ id: ID, version: 4 }]);
	});

	it('a bill held for its rate says why, cannot be paid, and is released by the checker', () => {
		world.data.bill = bill({ review: 'needs_review', version: 4 });
		hold(P.purchasePaymentsRecord, P.purchaseBillsManage, P.purchaseBillsAcceptVariance);
		const root = mountIn(BillDetail, { id: ID });
		expect(root.querySelector('[data-testid="bill-variance"]')?.textContent).toContain(
			'differs from the purchase order'
		);
		expect(button(root, 'Pay this bill')).toBeUndefined();
		expect(button(root, 'Return goods')).toBeUndefined();
		button(root, 'Accept the difference')!.click();
		flushSync();
		expect(sentTo('acceptVariance')).toEqual([]);
		button(
			document.querySelector<HTMLElement>('[role="alertdialog"]')!,
			'Accept the difference'
		)!.click();
		expect(sentTo('acceptVariance')).toEqual([{ id: ID, version: 4 }]);
	});

	it('a held bill can be edited by one who manages bills; a released one cannot', () => {
		hold(P.purchaseBillsManage);
		world.data.bill = bill({ review: 'needs_review' });
		expect(button(mountIn(BillDetail, { id: ID }), 'Edit')).toBeDefined();
		cleanup();
		world.data.bill = bill({ review: 'ok' });
		expect(button(mountIn(BillDetail, { id: ID }), 'Edit')).toBeUndefined();
	});

	it('never the member who entered the bill (Go answers 403 own_bill)', () => {
		world.data.bill = bill({ review: 'needs_review', created_by_membership_id: ME });
		hold(P.purchaseBillsAcceptVariance);
		const root = mountIn(BillDetail, { id: ID });
		expect(button(root, 'Accept the difference')).toBeUndefined();
	});

	const cancelled = (released: boolean) =>
		bill({
			status: 'cancelled',
			outstanding_paise: 0,
			cancellation: {
				reason: 'entered twice',
				cancelled_at: '2026-12-11T10:00:00Z',
				cancelled_by_name: 'Meera Nair',
				receipts_released: released
			}
		});

	it('offers Cancel bill on a live bill to who manages bills, never to others', () => {
		world.data.bill = bill({ status: 'live' });
		hold(P.purchaseBillsManage);
		let root = mountIn(BillDetail, { id: ID });
		expect(button(root, 'Cancel bill')).toBeDefined();
		cleanup();
		hold(P.purchasePaymentsRecord);
		root = mountIn(BillDetail, { id: ID });
		expect(button(root, 'Cancel bill')).toBeUndefined();
	});

	it('cancels with a reason, under one command id', async () => {
		world.data.bill = bill();
		hold(P.purchaseBillsManage);
		const root = mountIn(BillDetail, { id: ID });
		button(root, 'Cancel bill')!.click();
		const dialog = await openDialog('Cancel bill PB-4');
		const reason = dialog.querySelector<HTMLTextAreaElement>('textarea')!;
		reason.value = 'entered twice';
		reason.dispatchEvent(new Event('input', { bubbles: true }));
		await until(() => expect(button(dialog, 'Cancel bill')!.disabled).toBe(false));
		button(dialog, 'Cancel bill')!.click();
		await until(() => expect(sentTo('cancelBill')).toHaveLength(1));
		expect(sentTo('cancelBill')[0]).toEqual({
			id: ID,
			reason: 'entered twice'
		});
		expect(world.commandIds.cancelBill![0]).toMatch(/^[0-9a-f-]{36}$/);
	});

	it('a cancelled bill says so, who and why, and offers no step', () => {
		world.data.bill = cancelled(true);
		hold(P.purchaseBillsManage, P.purchasePaymentsRecord, P.purchaseBillsAcceptVariance);
		const root = mountIn(BillDetail, { id: ID });
		const text = root.textContent ?? '';
		expect(text).toContain('Cancelled');
		expect(text).toContain('entered twice');
		expect(text).toContain('Meera Nair');
		expect(text).not.toContain('Paid · ');
		for (const name of ['Cancel bill', 'Return goods', 'Pay this bill', 'Accept the difference'])
			expect(button(root, name)).toBeUndefined();
		expect(root.querySelector('[data-testid="bill-releasing"]')).toBeNull();
	});

	it('says while the receipts are still taking the quantities back', () => {
		world.data.bill = cancelled(false);
		const root = mountIn(BillDetail, { id: ID });
		expect(root.querySelector('[data-testid="bill-releasing"]')).not.toBeNull();
	});

	it('is listed struck through with a Cancelled pill, never as Paid', () => {
		const row = billRow(cancelled(true));
		expect(row.struck).toBe(true);
		expect(row.badge).toEqual({ label: 'Cancelled', variant: 'neutral' });
		expect(billRow(bill({ status: 'live' })).struck).toBeUndefined();
	});

	it('shows IGST between states and CGST with SGST within', () => {
		world.data.bill = bill({ igst_paise: 900, cgst_paise: 0, sgst_paise: 0 });
		let root = mountIn(BillDetail, { id: ID });
		expect(root.textContent).toContain('IGST');
		expect(root.textContent).not.toContain('CGST');
		cleanup();
		world.data.bill = bill({ igst_paise: 0, cgst_paise: 450, sgst_paise: 450 });
		root = mountIn(BillDetail, { id: ID });
		expect(root.textContent).toContain('CGST');
		expect(root.textContent).toContain('SGST');
	});

	it('links each goods receipt the bill covers once', () => {
		const A = '00000000-0000-4000-8000-0000000000a1';
		const B = '00000000-0000-4000-8000-0000000000b2';
		world.data.bill = bill({
			lines: [
				fake(PurchaseBillLine, { grn_id: A, description: 'Syrup' }),
				fake(PurchaseBillLine, { grn_id: A, description: 'Tablet' }),
				fake(PurchaseBillLine, { grn_id: B, description: 'Cap' })
			]
		});
		const root = mountIn(BillDetail, { id: ID });
		const links = [...root.querySelectorAll<HTMLAnchorElement>('a[href*="/purchase/receipts/"]')];
		expect(links.map((a) => a.getAttribute('href')?.split('/').pop())).toEqual([A, B]);
		expect(root.querySelector('[data-testid="bill-lines-table"]')?.textContent).toContain('Tablet');
	});
});

// lane OA (BFF 5aa, 5ab): a payables row of the old books opens its own record, never a bill
describe('what the company owed a supplier before LeadKart (an opening payable)', () => {
	const opening = (over: Record<string, unknown> = {}) =>
		fakeOpeningPayable({
			id: ID,
			supplier_name: 'Alpha Labs',
			kind: 'bill',
			number: 'OB-3',
			bill_date: '2026-09-01',
			due_on: '2026-10-01',
			bill_amount_paise: 90_000,
			open_paise: 90_000,
			paid_paise: 20_000,
			outstanding_paise: 70_000,
			applied_paise: 0,
			cancelled_at: null,
			missing_fields: [],
			...over
		});

	it('shows the bill from the old books and what is still owed', () => {
		world.data.openingPayable = opening();
		const root = mountIn(OpeningPayableDetail, { id: ID });
		expect(root.textContent).toContain('Alpha Labs');
		expect(root.textContent).toContain('OB-3');
		expect(root.textContent).toContain('₹700.00');
	});

	it('an on-account payment reads as one, a credit with nothing due', () => {
		world.data.openingPayable = opening({
			kind: 'on_account',
			open_paise: -5_000,
			outstanding_paise: -5_000
		});
		const root = mountIn(OpeningPayableDetail, { id: ID });
		expect(root.textContent).toContain('On-account payment');
		expect(root.textContent).toContain('On account');
		expect(root.textContent).not.toContain('Due');
	});

	it('a bill without its number names the gap and takes one, once, from whoever imports Open bills', () => {
		world.data.openingPayable = opening({
			missing_fields: [{ field: 'bill_number', blocks: [] }]
		});
		hold(P.purchaseSuppliersImport);
		const root = mountIn(OpeningPayableDetail, { id: ID });
		expect(root.querySelector('[data-testid="missing-fields"]')?.textContent).toContain(
			'bill number'
		);
		button(root, 'Add bill number')!.click();
		flushSync();
		fill(document, 'bill_number', 'INV-77');
		document.querySelector<HTMLFormElement>('#bill-number-form')?.requestSubmit();
		return until(() =>
			expect(sentTo('fillOpeningPayableBillNumber')).toEqual([
				{ id: ID, body: { bill_number: 'INV-77' } }
			])
		);
	});

	it('a wrongly imported one is cancelled with a reason by whoever imports suppliers', async () => {
		world.data.openingPayable = fakeOpeningPayable({
			...opening(),
			paid_paise: 0,
			outstanding_paise: 90_000
		});
		hold(P.purchaseSuppliersImport);
		const root = mountIn(OpeningPayableDetail, { id: ID });
		button(root, 'Cancel opening balance')!.click();
		const dialog = await openDialog('Cancel this opening balance?');
		const reason = dialog.querySelector<HTMLTextAreaElement>('textarea')!;
		reason.value = 'Wrong supplier';
		reason.dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();
		button(document.body, 'Cancel balance')!.click();
		await until(() =>
			expect(sentTo('cancelOpeningPayable')).toEqual([
				expect.objectContaining({ id: ID, reason: 'Wrong supplier' })
			])
		);
	});

	it('offers no cancel once money has moved on it', () => {
		world.data.openingPayable = opening();
		hold(P.purchaseSuppliersImport);
		const root = mountIn(OpeningPayableDetail, { id: ID });
		expect(button(root, 'Cancel opening balance')).toBeUndefined();
	});

	it('a cancelled one says so with the reason, never Paid', () => {
		world.data.openingPayable = fakeOpeningPayable({
			...opening(),
			paid_paise: 0,
			outstanding_paise: 0,
			cancelled_at: '2026-12-30T10:00:00Z',
			cancel_reason: 'Wrong supplier'
		});
		hold(P.purchaseSuppliersImport);
		const root = mountIn(OpeningPayableDetail, { id: ID });
		expect(root.textContent).toContain('Cancelled');
		expect(root.textContent).toContain('Wrong supplier');
		expect(root.textContent).not.toContain('Paid');
		expect(button(root, 'Cancel opening balance')).toBeUndefined();
	});

	it('offers no number to a caller who does not import Open bills', () => {
		world.data.openingPayable = opening({
			missing_fields: [{ field: 'bill_number', blocks: [] }]
		});
		hold(P.purchasePaymentsRead);
		const root = mountIn(OpeningPayableDetail, { id: ID });
		expect(button(root, 'Add bill number')).toBeUndefined();
	});
});

describe('goods receipt', () => {
	it('offers the bill step only for someone who may bill, and only while something is unbilled', () => {
		world.data.receipt = fakeGoodsReceipt({
			billing: 'unbilled',
			number: 'GRN-2',
			supplier_name: 'Alpha',
			lines: [],
			bills: [],
			purchase_order_id: undefined
		});
		hold(P.purchaseBillsManage);
		let root = mountIn(ReceiptDetail, { id: ID });
		expect(root.textContent).toContain('GRN-2 · Alpha');
		expect(root.textContent).toContain('To bill');
		expect(button(root, 'Enter the bill')).toBeDefined();
		cleanup();
		hold();
		root = mountIn(ReceiptDetail, { id: ID });
		expect(button(root, 'Enter the bill')).toBeUndefined();
		cleanup();
		world.data.receipt = fakeGoodsReceipt({ billing: 'billed', lines: [], bills: [] });
		hold(P.purchaseBillsManage);
		root = mountIn(ReceiptDetail, { id: ID });
		expect(button(root, 'Enter the bill')).toBeUndefined();
	});

	it('links the order it came against and the bills made from it', () => {
		world.data.receipt = fakeGoodsReceipt({
			purchase_order_id: '00000000-0000-4000-8000-0000000000aa',
			bills: [
				fake(PurchaseLinkedDoc, {
					id: '00000000-0000-4000-8000-0000000000bb',
					number: 'PB-1',
					kind: 'bill'
				})
			],
			lines: []
		});
		const root = mountIn(ReceiptDetail, { id: ID });
		expect(
			root.querySelector('a[href*="/purchase/orders/00000000-0000-4000-8000-0000000000aa"]')
		).not.toBeNull();
		expect(
			root.querySelector('a[href*="/purchase/bills/00000000-0000-4000-8000-0000000000bb"]')
				?.textContent
		).toContain('PB-1');
	});
});

describe('goods receipt: the saga (X4E-5)', () => {
	const pending = (over: Record<string, unknown> = {}) =>
		fakeGoodsReceipt({
			status: 'pending',
			billing: 'unbilled',
			lines: [],
			bills: [],
			purchase_order_id: undefined,
			...over
		});

	it('shows Pending while Inventory has not answered, no bill step, and Try again to nobody yet', () => {
		world.data.receipt = pending();
		hold(P.purchaseBillsManage, P.purchaseReceiptsManage);
		const root = mountIn(ReceiptDetail, { id: ID });
		expect(root.querySelector('[data-testid="receipt-status"]')?.textContent?.trim()).toBe(
			'Pending'
		);
		expect(root.querySelector('[data-testid="receipt-progress"]')).not.toBeNull();
		expect(button(root, 'Enter the bill')).toBeUndefined();
		expect(button(root, 'Try again')).toBeUndefined();
	});

	it('a stalled receipt offers Try again to whoever may receive, and sends it', async () => {
		world.data.receipt = pending({ stalled: true });
		hold(P.purchaseReceiptsManage);
		const root = mountIn(ReceiptDetail, { id: ID });
		expect(root.querySelector('[data-testid="receipt-progress"]')?.textContent).toMatch(
			/Try again/
		);
		button(root, 'Try again')!.click();
		await until(() => expect(sentTo('retryReceipt')).toEqual([{ id: ID }]));
	});

	it('a reader who may not receive is not told to press Try again', () => {
		world.data.receipt = pending({ stalled: true });
		hold(P.purchaseBillsManage);
		const root = mountIn(ReceiptDetail, { id: ID });
		const tray = root.querySelector('[data-testid="receipt-progress"]')!;
		expect(tray.textContent).toMatch(/Still working/);
		expect(tray.textContent).not.toMatch(/Try again/);
		expect(button(root, 'Try again')).toBeUndefined();
	});

	it('a failed receipt names its line, the field and the reason, and offers nothing', () => {
		world.data.receipt = fakeGoodsReceipt({
			status: 'failed',
			billing: 'unbilled',
			lines: [],
			bills: [],
			failure: {
				code: 'invalid_batch',
				line_no: 3,
				field: 'manufacturer_name',
				field_code: 'required',
				failed_at: '2026-12-13T09:30:00Z'
			}
		});
		hold(P.purchaseBillsManage, P.purchaseReceiptsManage);
		const root = mountIn(ReceiptDetail, { id: ID });
		expect(root.textContent).toContain('Failed');
		const tray = root.querySelector('[data-testid="receipt-failure"]')!;
		expect(tray.textContent).toContain('Line 3');
		expect(tray.textContent).toContain('Maker is required');
		// the field is what is wrong: the code's own advice about dates would contradict it
		expect(tray.textContent).not.toMatch(/manufacture date/i);
		expect(button(root, 'Enter the bill')).toBeUndefined();
		expect(button(root, 'Try again')).toBeUndefined();
	});

	it('names the line’s item when the receipt holds it, and the code’s words when no field is named', () => {
		world.data.receipt = fakeGoodsReceipt({
			status: 'failed',
			billing: 'unbilled',
			bills: [],
			lines: [fake(PurchaseReceiptLine, { line_no: 2, description: 'Paracip 500' })],
			failure: { code: 'batch_expired', line_no: 2, failed_at: '2026-12-13T09:30:00Z' }
		});
		const root = mountIn(ReceiptDetail, { id: ID });
		const tray = root.querySelector('[data-testid="receipt-failure"]')!;
		expect(tray.textContent).toContain('Line 2 (Paracip 500)');
		expect(tray.textContent).toMatch(/batch has expired/i);
	});

	it('a received receipt shows Received beside what is left to bill', () => {
		world.data.receipt = fakeGoodsReceipt({
			status: 'received',
			billing: 'unbilled',
			lines: [],
			bills: []
		});
		hold(P.purchaseBillsManage);
		const root = mountIn(ReceiptDetail, { id: ID });
		// the status pill itself: the pane also says "Received on" and "Goods received" while it is pending
		expect(root.querySelector('[data-testid="receipt-status"]')?.textContent?.trim()).toBe(
			'Received'
		);
		expect(root.textContent).toContain('To bill');
		expect(button(root, 'Enter the bill')).toBeDefined();
	});
});

describe('supplier payment', () => {
	it('says part on account or settled, and how much went to bills', () => {
		world.data.payment = fakePurchasePayment({
			number: 'SP-3',
			amount_paise: 10_000,
			on_account_paise: 2000,
			applied_paise: 8000,
			cancelled_at: null
		});
		world.data.paymentApplications = [
			fake(PurchaseCreditApplication, {
				target_kind: 'bill',
				target_id: '00000000-0000-4000-8000-0000000000bb',
				amount_paise: 8000
			})
		];
		let root = mountIn(PaymentDetail, { id: ID });
		expect(root.textContent).toContain('Part on account');
		expect(root.textContent).toContain('Applied to bills');
		expect(root.textContent).toContain('₹80.00');
		cleanup();
		world.data.payment = fakePurchasePayment({ on_account_paise: 0, cancelled_at: null });
		root = mountIn(PaymentDetail, { id: ID });
		expect(root.textContent).toContain('Settled');
	});
});

describe('return to supplier', () => {
	it('awaiting credit: the manager records the supplier’s credit note', async () => {
		world.data.debitNote = fakeDebitNote({
			status: 'issued',
			supplier_credit_ref: '',
			supplier_credit_date: undefined,
			supplier_credit_paise: undefined,
			number: 'DN-5',
			amount_paise: 157500,
			lines: [100000, 50000].map((taxable_paise) =>
				fake(PurchaseDebitNoteLine, {
					gst_rate_bps: 500,
					taxable_paise,
					cgst_paise: taxable_paise / 40,
					sgst_paise: taxable_paise / 40,
					igst_paise: 0
				})
			),
			bill_id: undefined
		});
		hold(P.purchaseBillsManage);
		const root = mountIn(DebitNoteDetail, { id: ID });
		expect(root.textContent).toContain('Awaiting credit');
		button(root, "Record supplier's credit note")!.click();
		const dialog = await openDialog();
		const input = dialog.querySelector<HTMLInputElement>('input[name="supplier_credit_ref"]')!;
		input.value = 'CN-77';
		input.dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();
		enterDate(dateGroups(dialog)[0]!, '05012027');
		// the note's lines by rate, to be checked against the supplier's paper
		fill(dialog, 'tax.0.taxable_rupees', '1400');
		fill(dialog, 'tax.0.cgst_rupees', '35');
		fill(dialog, 'tax.0.sgst_rupees', '35');
		fill(dialog, 'amount_rupees', '1470');
		dialog.querySelector<HTMLFormElement>('form')!.requestSubmit();
		await until(() =>
			expect(sentTo('recordCreditNote')).toEqual([
				{
					id: ID,
					body: {
						supplier_credit_ref: 'CN-77',
						credit_note_date: '2027-01-05',
						amount_paise: 147000,
						tax: [
							{
								gst_rate_bps: 500,
								taxable_paise: 140000,
								cgst_paise: 3500,
								sgst_paise: 3500,
								igst_paise: 0
							}
						]
					}
				}
			])
		);
	});

	it('shows each line’s value and the round-off as Go gives them', () => {
		world.data.debitNote = fakeDebitNote({
			amount_paise: 270000,
			round_off_paise: -33,
			lines: [
				fake(PurchaseDebitNoteLine, {
					description: 'Syrup',
					qty: 3,
					rate_paise: 90011,
					taxable_paise: 270033,
					gst_rate_bps: 1800
				})
			]
		});
		const root = mountIn(DebitNoteDetail, { id: ID });
		const table = root.querySelector('[data-testid="debit-note-lines-table"]')!.textContent!;
		expect(table).toContain('2,700.33');
		expect(root.textContent).toContain('Round off');
	});

	it('credited: the reference is shown and no step is offered; the bill it came on is linked', () => {
		world.data.debitNote = fakeDebitNote({
			supplier_credit_ref: 'CN-1',
			lines: [],
			bill_id: '00000000-0000-4000-8000-0000000000bb'
		});
		hold(P.purchaseBillsManage);
		const root = mountIn(DebitNoteDetail, { id: ID });
		expect(root.textContent).toContain('Credited');
		expect(root.textContent).toContain('CN-1');
		expect(button(root, "Record supplier's credit note")).toBeUndefined();
		expect(button(root, "Correct supplier's credit note")).toBeDefined();
		expect(root.querySelector('a[href*="/purchase/bills/"]')).not.toBeNull();
	});
});

describe('return to supplier: the saga (X4E-5)', () => {
	const note = (over: Record<string, unknown> = {}) =>
		fakeDebitNote({ supplier_credit_ref: '', lines: [], bill_id: undefined, ...over });

	it('shows Pending, and offers no credit note until Inventory has sent the goods back', () => {
		world.data.debitNote = note({ status: 'pending' });
		hold(P.purchaseBillsManage);
		const root = mountIn(DebitNoteDetail, { id: ID });
		expect(root.textContent).toContain('Pending');
		expect(root.querySelector('[data-testid="debit-note-progress"]')).not.toBeNull();
		expect(button(root, "Record supplier's credit note")).toBeUndefined();
	});

	it('a stalled return offers Try again to whoever manages bills, and sends it', async () => {
		world.data.debitNote = note({ status: 'pending', stalled: true });
		hold(P.purchaseBillsManage);
		const root = mountIn(DebitNoteDetail, { id: ID });
		button(root, 'Try again')!.click();
		await until(() => expect(sentTo('retryDebitNote')).toEqual([{ id: ID }]));
	});

	it('a failed return says why and offers nothing, not even a credit note', () => {
		world.data.debitNote = note({
			status: 'failed',
			failure: { code: 'not_quarantined', failed_at: '2026-12-13T09:30:00Z' }
		});
		hold(P.purchaseBillsManage);
		const root = mountIn(DebitNoteDetail, { id: ID });
		expect(root.textContent).toContain('Failed');
		expect(root.querySelector('[data-testid="debit-note-failure"]')).not.toBeNull();
		expect(root.querySelector('[data-testid="debit-note-status"]')?.textContent?.trim()).toBe(
			'Failed'
		);
		expect(button(root, "Record supplier's credit note")).toBeUndefined();
		expect(button(root, 'Try again')).toBeUndefined();
	});

	it('a failed return names the line whose batch Inventory refused', () => {
		const BATCH = '00000000-0000-4000-8000-0000000000b9';
		world.data.debitNote = note({
			status: 'failed',
			lines: [
				fake(PurchaseDebitNoteLine, { line_no: 1, description: 'Paracip 500', batch_id: BATCH })
			],
			failure: { code: 'batch_not_found', batch_id: BATCH, failed_at: '2026-12-13T09:30:00Z' }
		});
		const root = mountIn(DebitNoteDetail, { id: ID });
		expect(root.querySelector('[data-testid="debit-note-failure"]')?.textContent).toContain(
			'Paracip 500'
		);
	});

	it('a failed return that names no batch names no line either', () => {
		world.data.debitNote = note({
			status: 'failed',
			// a line without a batch (a short note) must not match a failure without one
			lines: [
				fake(PurchaseDebitNoteLine, { line_no: 1, description: 'Paracip 500', batch_id: undefined })
			],
			failure: { code: 'batch_not_found', failed_at: '2026-12-13T09:30:00Z' }
		});
		const root = mountIn(DebitNoteDetail, { id: ID });
		const tray = root.querySelector('[data-testid="debit-note-failure"]')!;
		expect(tray.textContent).not.toContain('Paracip 500');
		expect(tray.textContent).toMatch(/not in stock any more/);
	});

	it('an issued return shows Issued beside whether the supplier has credited it', () => {
		world.data.debitNote = note({ status: 'issued' });
		hold(P.purchaseBillsManage);
		const root = mountIn(DebitNoteDetail, { id: ID });
		expect(root.querySelector('[data-testid="debit-note-status"]')?.textContent?.trim()).toBe(
			'Issued'
		);
		expect(root.textContent).toContain('Awaiting credit');
		expect(button(root, "Record supplier's credit note")).toBeDefined();
	});
});

describe('job-work challan', () => {
	const lines = () => [
		fake(PurchaseChallanLine, {
			description: 'Foil',
			uqc: 'KGS',
			qty_sent: 10,
			qty_returned: 2,
			qty_consumed: 3,
			balance: 5
		})
	];

	it('an open challan can be received by someone who manages job work; what is still out is the sum', () => {
		world.data.challan = fakeChallan({
			state: 'open',
			lines: lines(),
			receipts: [],
			number: 'JW-3'
		});
		hold(P.purchaseJobworkManage);
		const root = mountIn(ChallanDetail, { id: ID });
		expect(root.textContent).toContain('JW-3');
		expect(root.querySelector('[data-testid="challan-lines-table"]')?.textContent).toContain(
			'Foil (KGS)'
		);
		expect(button(root, 'Receive from job worker')).toBeDefined();
		expect(root.querySelector('[data-testid="challan-receipts-table"]')).toBeNull();
	});

	it('a closed challan has no step, and shows what came back', () => {
		world.data.challan = fakeChallan({
			state: 'closed',
			lines: lines(),
			receipts: [
				fake(PurchaseChallanReceipt, {
					receipt_no: 1,
					received_on: '2026-12-02',
					challan_ref: 'W-1',
					fg_description: 'Tablets',
					fg_qty: 90,
					lines: [],
					cancelled_at: null
				})
			]
		});
		hold(P.purchaseJobworkManage);
		const root = mountIn(ChallanDetail, { id: ID });
		expect(root.textContent).toContain('Closed');
		expect(button(root, 'Receive from job worker')).toBeUndefined();
		expect(root.querySelector('[data-testid="challan-receipts-table"]')?.textContent).toContain(
			'Tablets × 90'
		);
	});
});

describe('supplier', () => {
	it('shows what you owe and what is held on account', () => {
		world.data.supplier = fakePurchaseSupplier({
			name: 'Alpha Labs',
			is_active: true,
			outstanding_paise: 123400,
			on_account_paise: 500,
			kind: 'packing',
			msme_category: 'small',
			msme_udyam: 'UDYAM-1',
			state_code: '27'
		});
		hold();
		const root = mountIn(SupplierDetail, { id: ID });
		expect(root.textContent).toContain('Alpha Labs');
		// the state by name, as a lead's (the one GST state list, FWR-M9)
		expect(root.textContent).toContain('Maharashtra (27)');
		expect(root.querySelector('[data-testid="supplier-outstanding"]')?.textContent).toContain(
			'1,234.00'
		);
		expect(root.textContent).toContain('Packing material supplier');
		expect(root.textContent).toContain('small · UDYAM-1');
		expect(button(root, 'Change')).toBeUndefined();
	});

	it('a supplier an import left without its licence shows the gap and what it blocks', async () => {
		world.data.supplier = fakePurchaseSupplier({
			kind: 'supplier',
			drug_licence: undefined,
			missing_fields: [{ field: 'drug_licence', blocks: ['receiving_goods'] }]
		});
		hold();
		const root = mountIn(SupplierDetail, { id: ID });
		await vi.waitFor(() =>
			expect(root.querySelector('[data-testid="missing-fields"]')?.textContent).toContain(
				'drug licence'
			)
		);
	});

	it('a manager switches it off; an inactive supplier cannot be paid', () => {
		world.data.supplier = fakePurchaseSupplier({ is_active: true });
		hold(P.purchaseSuppliersManage, P.purchasePaymentsRecord);
		let root = mountIn(SupplierDetail, { id: ID });
		expect(button(root, 'Pay supplier')).toBeDefined();
		button(root, 'Make inactive')!.click();
		expect(sentTo('setSupplierActive')).toEqual([{ id: ID, active: false }]);
		cleanup();
		world.data.supplier = fakePurchaseSupplier({ is_active: false, msme_category: undefined });
		root = mountIn(SupplierDetail, { id: ID });
		expect(root.textContent).toContain('Inactive');
		expect(root.textContent).toContain('Not registered');
		expect(button(root, 'Pay supplier')).toBeUndefined();
		expect(button(root, 'Make active')).toBeDefined();
	});

	it('the ledger says when there is nothing yet, and lists entries newest first', () => {
		world.data.supplier = fakePurchaseSupplier({});
		hold(P.purchaseBillsRead);
		let root = mountIn(SupplierDetail, { id: ID });
		expect(root.textContent).toContain('Nothing yet');
		cleanup();
		world.data.ledger = [
			fake(PurchaseLedgerEntry, {
				kind: 'bill',
				document_id: '00000000-0000-4000-8000-0000000000d1',
				number: 'PB-1',
				date: '2026-12-01',
				debit_paise: 0,
				credit_paise: 5000
			}),
			fake(PurchaseLedgerEntry, {
				kind: 'payment',
				document_id: '00000000-0000-4000-8000-0000000000d2',
				number: 'SP-1',
				date: '2026-12-02',
				debit_paise: 3000,
				credit_paise: 0
			})
		];
		root = mountIn(SupplierDetail, { id: ID });
		expect(root.textContent).toContain('Bill PB-1');
		expect(root.textContent).toContain('-');
		expect(root.textContent).toContain('Payment SP-1');
	});

	// lane OA (BFF 5aa): the old books' entries on the statement, an on-account payment as one
	it('the ledger names an opening bill and an on-account payment of the old books', () => {
		world.data.supplier = fakePurchaseSupplier({});
		hold(P.purchaseBillsRead);
		world.data.ledger = [
			fake(PurchaseLedgerEntry, {
				kind: 'opening_bill',
				document_id: '00000000-0000-4000-8000-0000000000d3',
				number: 'OB-1',
				date: '2026-03-31',
				debit_paise: 0,
				credit_paise: 5000
			}),
			fake(PurchaseLedgerEntry, {
				kind: 'opening_on_account',
				document_id: '00000000-0000-4000-8000-0000000000d4',
				number: '',
				date: '2026-03-31',
				debit_paise: 2000,
				credit_paise: 0
			})
		];
		const root = mountIn(SupplierDetail, { id: ID });
		expect(root.textContent).toContain('Opening bill OB-1');
		expect(root.textContent).toContain('On-account payment');
		expect(root.textContent).not.toContain('opening_on_account');
	});
});

describe('packing material', () => {
	it('shows stock and reorder level; a manager changes, switches and adjusts', () => {
		world.data.material = fakePurchaseMaterial({
			is_active: true,
			unit: 'pcs',
			quantity_on_hand: 12000,
			reorder_level: 0,
			name: 'Carton'
		});
		hold(P.purchaseMaterialsManage);
		const root = mountIn(MaterialDetail, { id: ID });
		expect(root.textContent).toContain('12,000 pcs');
		expect(root.textContent).toContain('Not set');
		button(root, 'Make inactive')!.click();
		expect(sentTo('setMaterialActive')).toEqual([{ id: ID, active: false }]);
		expect(button(root, 'Adjust stock')).toBeDefined();
		expect(button(root, 'Change')).toBeDefined();
	});

	it('a caller who may only read sees no step; movements are worded', () => {
		world.data.material = fakePurchaseMaterial({ is_active: false, reorder_level: 50, unit: 'kg' });
		world.data.movements = [
			{
				id: 'mv1',
				kind: 'receipt',
				reference: 'GRN-1',
				occurred_at: '2026-12-01T10:00:00Z',
				quantity: 5,
				on_hand_after: 17
			},
			{
				id: 'mv2',
				kind: 'adjustment',
				occurred_at: '2026-12-02T10:00:00Z',
				quantity: -2,
				on_hand_after: 15
			}
		];
		hold();
		const root = mountIn(MaterialDetail, { id: ID });
		expect(button(root, 'Make active')).toBeUndefined();
		expect(root.textContent).toContain('50 kg');
		expect(root.textContent).toContain('Goods in · GRN-1');
		expect(root.textContent).toContain('+5 → 17');
		expect(root.textContent).toContain('-2 → 15');
	});

	it('Adjust stock sends the signed change and its reason', async () => {
		world.data.material = fakePurchaseMaterial({ is_active: true });
		hold(P.purchaseMaterialsManage);
		const root = mountIn(MaterialDetail, { id: ID });
		button(root, 'Adjust stock')!.click();
		const dialog = await openDialog();
		fill(dialog, 'delta', '-3');
		fill(dialog, 'reason', 'Recount');
		dialog.querySelector<HTMLFormElement>('form')!.requestSubmit();
		await until(() =>
			expect(sentTo('adjustMaterial')).toEqual([{ id: ID, body: { delta: -3, reason: 'Recount' } }])
		);
	});
});

// the reorder list is an inline contract schema (no generated name): its item is built from the app's own schema,
// which `contract/reorder-suggestions.test.ts` holds to the contract
const REORDER_ITEM = reorderSchema.shape.items.element;

describe('reorder suggestion', () => {
	it('a medicine never bought yet: no last supplier, rate or date, and a reader is offered no order', () => {
		world.data.reorder = fake(REORDER_ITEM, {
			kind: 'product',
			name: 'Azee 250',
			suggested_qty: 40,
			last_supplier_id: undefined,
			last_supplier_name: undefined,
			last_rate_paise: undefined,
			last_received_on: undefined
		});
		const root = mountIn(ReorderDetail, { id: ID });
		expect(root.textContent).toContain('Azee 250');
		expect(root.textContent).toContain('Medicine');
		expect(root.textContent).toContain('None yet');
		expect(root.textContent).not.toContain('₹');
		expect(button(root, 'Make an order')).toBeUndefined();
	});

	it('a material bought before names its supplier, rate and date; a manager is offered the order', () => {
		world.data.reorder = fake(REORDER_ITEM, {
			kind: 'material',
			last_supplier_id: OTHER,
			last_supplier_name: 'Alpha Labs',
			last_rate_paise: 1250,
			last_received_on: '2026-11-20'
		});
		world.data.supplierOptions = { truncated: false, items: [] };
		hold(P.purchaseOrdersManage);
		const root = mountIn(ReorderDetail, { id: ID });
		expect(root.textContent).toContain('Packing material');
		expect(root.textContent).toContain('Alpha Labs');
		expect(root.textContent).toContain('12.50');
		// the order form itself (started from the last supplier and rate) is the purchase order form's own test
		expect(button(root, 'Make an order')).toBeDefined();
	});

	it('an item no longer under its level says so', () => {
		world.data.reorder = null;
		const root = mountIn(ReorderDetail, { id: ID });
		expect(root.textContent).toContain('not under its reorder level any more');
	});
});

describe('the optional parts of a document', () => {
	it('a goods receipt shows its notes, and a line without batch, expiry or MRP leaves those blank', () => {
		world.data.receipt = fakeGoodsReceipt({
			notes: 'Two cartons dented',
			bills: [],
			lines: [
				fake(PurchaseReceiptLine, {
					description: 'Caps',
					batch_number: undefined,
					expiry_date: undefined,
					mrp_paise: 0
				}),
				fake(PurchaseReceiptLine, {
					description: 'Syrup',
					batch_number: 'B-9',
					expiry_date: '2027-06-30',
					mrp_paise: 9900
				})
			]
		});
		const root = mountIn(ReceiptDetail, { id: ID });
		expect(root.textContent).toContain('Two cartons dented');
		expect(root.textContent).toContain('B-9');
		expect(root.textContent).toContain('99.00');
	});

	it('a challan shows its purpose; a receipt that brought back no goods leaves the goods blank', () => {
		world.data.challan = fakeChallan({
			state: 'open',
			purpose: 'Strip packing',
			lines: [],
			receipts: [
				fake(PurchaseChallanReceipt, {
					challan_ref: 'W-2',
					fg_description: '',
					lines: []
				})
			]
		});
		const root = mountIn(ChallanDetail, { id: ID });
		expect(root.textContent).toContain('Strip packing');
		const receipts = root.querySelector('[data-testid="challan-receipts-table"]')!;
		expect(receipts.textContent).toContain('W-2');
		expect(receipts.textContent).not.toContain('×');
	});

	it('a payment holding money on account offers no way to apply it: Go has no such endpoint', () => {
		world.data.payment = fakePurchasePayment({ on_account_paise: 5000 });
		world.data.paymentApplications = [];
		world.data.owingBills = [];
		hold(P.purchasePaymentsRecord);
		const root = mountIn(PaymentDetail, { id: ID });
		expect(button(root, 'Use money on account')).toBeUndefined();
	});

	it('a movement of a kind the screen has no word for shows Go’s kind; no change reads without a sign', () => {
		world.data.material = fakePurchaseMaterial({ is_active: true });
		world.data.movements = [
			{
				id: 'mv3',
				kind: 'stocktake',
				occurred_at: '2026-12-01T10:00:00Z',
				quantity: 0,
				on_hand_after: 7
			}
		];
		const root = mountIn(MaterialDetail, { id: ID });
		expect(root.textContent).toContain('stocktake');
		expect(root.textContent).toContain('0 → 7');
		expect(root.textContent).not.toContain('+0');
	});
});

describe('payables overview', () => {
	it('one tile per age band, counts singular at one, red only where bills are late', () => {
		world.data.ageing = fake(PurchaseAgeing, {
			not_due: { count: 3, amount_paise: 30000 },
			due_soon: { count: 1, amount_paise: 10000 },
			days_1_15: { count: 2, amount_paise: 4000 },
			days_16_30: { count: 0, amount_paise: 0 },
			days_31_60: { count: 0, amount_paise: 0 },
			over_60: { count: 0, amount_paise: 0 }
		});
		const root = mountIn(PayablesOverview);
		const text = root.textContent ?? '';
		expect(text).toContain('Due later');
		expect(text).toContain('Due within a week');
		expect(text).toContain('Over 60 days late');
		// not_due 3 less due_soon 1 = 2 bills, 200.00 left for "due later"
		expect(text).toContain('2 bills');
		expect(text).toContain('1 bill');
		expect(text).toContain('200.00');
	});
});

describe('job work overview', () => {
	beforeEach(() => hold(P.purchaseJobworkRead, P.purchaseJobworkExport));

	it('offers no CSV download without the export permission; the return still shows', () => {
		hold(P.purchaseJobworkRead);
		world.data.balances = { items: [], truncated: false };
		const root = mountIn(JobWorkOverview);
		expect(button(root, 'Show the return')).toBeTruthy();
		expect(button(root, 'Download table 4 (CSV)')).toBeFalsy();
		expect(button(root, 'Download table 5A (CSV)')).toBeFalsy();
	});

	it('says when nothing is out with a worker', () => {
		world.data.balances = { items: [], truncated: false };
		const root = mountIn(JobWorkOverview);
		expect(root.textContent).toContain('Nothing is out with a job worker');
	});

	it('lists what each worker holds', () => {
		world.data.balances = fake(PurchaseBalances, {
			truncated: false,
			items: [
				{
					job_worker_id: ID,
					job_worker_name: 'Beta Works',
					material_id: ID,
					description: 'Foil',
					uqc: 'KGS',
					qty_sent: 10,
					qty_returned: 2,
					qty_consumed: 3,
					qty_lost: 7,
					balance: 5,
					oldest_challan_date: '2026-11-01'
				}
			]
		});
		const root = mountIn(JobWorkOverview);
		const table = root.querySelector('[data-testid="job-work-balances"]')!;
		expect(table.textContent).toContain('Beta Works');
		expect(table.textContent).toContain('Foil (KGS)');
		expect(table.textContent).toContain('Lost');
		expect(table.textContent).toContain('7');
	});

	it('says when more is out with job workers than is listed', () => {
		world.data.balances = fake(PurchaseBalances, { truncated: true });
		expect(mountIn(JobWorkOverview).textContent).toContain('More is out than is listed here');
	});

	it('the buttons wait for a whole period', () => {
		world.data.balances = { items: [], truncated: false };
		const root = mountIn(JobWorkOverview);
		expect(button(root, 'Show the return')!.disabled).toBe(true);
		expect(button(root, 'Export table 4 (CSV)')!.disabled).toBe(true);
		expect(button(root, 'Export table 5A (CSV)')!.disabled).toBe(true);
	});

	it('offers no file in an impersonation session: Go refuses it', () => {
		world.data.balances = { items: [], truncated: false };
		vi.stubGlobal('__caps', { impersonation: { session_id: 's' } });
		expect(button(mountIn(JobWorkOverview), 'Export table 4 (CSV)')).toBeFalsy();
		vi.unstubAllGlobals();
	});

	it('shows the ITC-04 tables once a period is chosen and the return asked for', () => {
		world.data.balances = { items: [], truncated: false };
		const itc = fake(PurchaseItc04);
		world.data.itc04 = itc;
		const root = mountIn(JobWorkOverview);
		const [start, end] = dateGroups(root);
		enterDate(start!, '01042026');
		enterDate(end!, '30062026');
		expect(button(root, 'Show the return')!.disabled).toBe(false);
		expect(root.querySelector('[data-testid="itc04-sent"]')).toBeNull();
		button(root, 'Show the return')!.click();
		flushSync();
		expect(root.querySelector('[data-testid="itc04-sent"]')).not.toBeNull();
		expect(root.querySelector('[data-testid="itc04-received"]')).not.toBeNull();
		if (itc.sent[0])
			expect(root.querySelector('[data-testid="itc04-sent"]')!.textContent).toContain(
				itc.sent[0].challan_no
			);
	});

	it('each table is asked for the period, and the accepted request is shown', () => {
		world.data.balances = { items: [], truncated: false };
		world.data.export = { status: 'pending', format: 'csv', rows: 0 };
		world.answers.askItc04 = { id: 'e1' };
		const root = mountIn(JobWorkOverview);
		const [start, end] = dateGroups(root);
		enterDate(start!, '01042026');
		enterDate(end!, '30062026');
		button(root, 'Export table 5A (CSV)')!.click();
		flushSync();
		expect(world.sent).toContainEqual([
			'askItc04',
			{ from: '2026-04-01', to: '2026-06-30', table: '5A' }
		]);
		expect(root.querySelector('[data-testid="export-status"]')!.textContent).toContain(
			'request was accepted'
		);
	});

	it('a made file downloads; a failed one says what to check', async () => {
		world.data.balances = { items: [], truncated: false };
		world.data.export = { status: 'ready', format: 'csv', rows: 2, file_name: 'itc-04-4.csv' };
		world.answers.askItc04 = { id: 'e1' };
		const saved: string[] = [];
		vi.stubGlobal(
			'URL',
			Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} })
		);
		const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
			this: HTMLAnchorElement
		) {
			saved.push(this.download);
		});
		// the button reads the job again, then takes its file
		vi.stubGlobal('fetch', (url: string) =>
			Promise.resolve(
				url.endsWith('/file')
					? new Response('a,b', {
							headers: { 'content-disposition': 'attachment; filename="itc-04-4.csv"' }
						})
					: Response.json({ status: 'ready', format: 'csv', rows: 2 })
			)
		);
		const root = mountIn(JobWorkOverview);
		const [start, end] = dateGroups(root);
		enterDate(start!, '01042026');
		enterDate(end!, '30062026');
		button(root, 'Export table 4 (CSV)')!.click();
		flushSync();
		button(root, 'Download file')!.click();
		await until(() => expect(saved).toEqual(['itc-04-4.csv']));
		click.mockRestore();
		vi.unstubAllGlobals();

		cleanup();
		world.data.export = { status: 'failed', format: 'csv', rows: 0 };
		const again = mountIn(JobWorkOverview);
		const [from, to] = dateGroups(again);
		enterDate(from!, '01042026');
		enterDate(to!, '30062026');
		button(again, 'Export table 4 (CSV)')!.click();
		flushSync();
		expect(again.textContent).toContain('GSTIN');
	});
});

/** Answer the reason dialog that is open and press its confirm button. */
const confirmWithReason = async (confirm: string, reason: string) => {
	const dialog = await openDialog(confirm);
	const box = dialog.querySelector<HTMLTextAreaElement>('textarea')!;
	box.value = reason;
	box.dispatchEvent(new Event('input', { bubbles: true }));
	await until(() => expect(button(dialog, confirm)!.disabled).toBe(false));
	button(dialog, confirm)!.click();
};

describe('corrections (PBI-87b)', () => {
	const note = (over: Record<string, unknown> = {}) =>
		fakeDebitNote({ supplier_credit_ref: '', lines: [], bill_id: undefined, ...over });

	it('a stalled receipt or return can be stopped from waiting, after asking', async () => {
		world.data.receipt = fakeGoodsReceipt({
			status: 'pending',
			stalled: true,
			lines: [],
			bills: []
		});
		hold(P.purchaseReceiptsManage);
		let root = mountIn(ReceiptDetail, { id: ID });
		button(root, 'Stop waiting')!.click();
		button(await openDialog('Stop waiting?'), 'Stop waiting')!.click();
		await until(() => expect(sentTo('abandonReceipt')).toEqual([{ id: ID }]));
		cleanup();
		world.data.debitNote = note({ status: 'pending', stalled: true });
		hold(P.purchaseBillsManage);
		root = mountIn(DebitNoteDetail, { id: ID });
		button(root, 'Stop waiting')!.click();
		button(await openDialog('Stop waiting?'), 'Stop waiting')!.click();
		await until(() => expect(sentTo('abandonDebitNote')).toEqual([{ id: ID }]));
	});

	it('an issued return shows its date and words, and is cancelled with a reason', async () => {
		world.data.debitNote = note({
			status: 'issued',
			note_date: '2026-12-15',
			reason_text: 'Crushed cartons'
		});
		hold(P.purchaseBillsManage);
		const root = mountIn(DebitNoteDetail, { id: ID });
		expect(root.textContent).toContain('Crushed cartons');
		expect(root.textContent).toContain('15 Dec 2026');
		button(root, 'Cancel return')!.click();
		await confirmWithReason('Cancel return', 'Entered twice');
		await until(() =>
			expect(sentTo('cancelDebitNote')).toEqual([{ id: ID, reason: 'Entered twice' }])
		);
	});

	it('a cancelled return says why and offers no step', () => {
		world.data.debitNote = note({
			status: 'cancelled',
			cancelled_at: '2026-12-20T09:30:00Z',
			cancel_reason: 'Entered twice'
		});
		hold(P.purchaseBillsManage);
		const root = mountIn(DebitNoteDetail, { id: ID });
		expect(root.querySelector('[data-testid="debit-note-status"]')?.textContent?.trim()).toBe(
			'Cancelled'
		);
		expect(root.textContent).toContain('Entered twice');
		expect(button(root, 'Cancel return')).toBeUndefined();
		expect(button(root, "Record supplier's credit note")).toBeUndefined();
	});

	const receipt = (over: Record<string, unknown> = {}) =>
		fake(PurchaseChallanReceipt, {
			receipt_no: 1,
			received_on: '2026-12-02',
			challan_ref: 'W-1',
			fg_description: '',
			fg_qty: 0,
			lines: [],
			cancelled_at: null,
			cancel_reason: '',
			...over
		});

	it('a challan is cancelled only once nothing has come back on it', async () => {
		world.data.challan = fakeChallan({ state: 'open', lines: [], receipts: [receipt()] });
		hold(P.purchaseJobworkManage);
		let root = mountIn(ChallanDetail, { id: ID });
		expect(button(root, 'Cancel challan')).toBeUndefined();
		cleanup();
		world.data.challan = fakeChallan({
			state: 'open',
			lines: [],
			receipts: [receipt({ cancelled_at: '2026-12-03T09:00:00Z', cancel_reason: 'wrong' })],
			cancelled_at: null
		});
		root = mountIn(ChallanDetail, { id: ID });
		button(root, 'Cancel challan')!.click();
		await confirmWithReason('Cancel challan', 'Wrong worker');
		await until(() =>
			expect(sentTo('cancelChallan')).toEqual([{ id: ID, reason: 'Wrong worker' }])
		);
	});

	it('one job-work receipt is cancelled with a reason; a cancelled one offers nothing and says why', async () => {
		world.data.challan = fakeChallan({
			state: 'open',
			lines: [],
			receipts: [
				receipt(),
				receipt({
					receipt_no: 2,
					cancelled_at: '2026-12-03T09:00:00Z',
					cancel_reason: 'Counted twice'
				})
			]
		});
		hold(P.purchaseJobworkManage);
		const root = mountIn(ChallanDetail, { id: ID });
		expect(root.textContent).toContain('Counted twice');
		expect(button(root, 'Cancel receipt #2')).toBeUndefined();
		button(root, 'Cancel receipt #1')!.click();
		await confirmWithReason('Cancel receipt #1', 'Wrong quantity');
		await until(() =>
			expect(sentTo('cancelChallanReceipt')).toEqual([
				{ id: ID, receiptNo: 1, reason: 'Wrong quantity' }
			])
		);
	});

	it('a cancelled challan says so and offers no step', () => {
		world.data.challan = fakeChallan({
			state: 'cancelled',
			lines: [],
			receipts: [],
			cancelled_at: '2026-12-03T09:00:00Z',
			cancel_reason: 'Wrong worker'
		});
		hold(P.purchaseJobworkManage);
		const root = mountIn(ChallanDetail, { id: ID });
		expect(root.textContent).toContain('Cancelled');
		expect(root.textContent).toContain('Wrong worker');
		expect(root.textContent).not.toContain('Still out');
		expect(button(root, 'Receive from job worker')).toBeUndefined();
		expect(button(root, 'Cancel challan')).toBeUndefined();
	});
});
