import { answered, asRecord, retryOptions, type Api, commandPerCall } from './api.ts';
import { liveCalls } from './consignment-flow.ts';
import {
	cleanup,
	expect,
	expectClean,
	liveApi,
	liveName,
	signedInAsOwnPerson,
	test
} from './live-spec-actions.ts';
import { endImpersonation, impersonate, scopeFingerprint } from './flows.ts';

/**
 * Goods in and goods back are sagas against the real Go (X4E-5): posting a receipt answers it `pending` and Inventory
 * takes the stock in by event, ending it `received`; issuing an expired-goods debit note answers `pending` and Inventory
 * sends the goods back, ending it `issued` (the bill, if any, was lowered at once).
 *
 * The file makes everything it needs, so it needs no data on the database and never spends anyone else's: a supplier, a
 * product on an active GST rate, a placed purchase order for it, then the receipt against that order; and for the return,
 * units of the batch the receipt made are set apart (quarantined), the only units Go lets go back. It runs as the company
 * (an impersonation session: operator scope is read-only and a write is the company's own; this file's person may open a
 * session and nothing else across companies, people.ts). Records are never deleted: the run's product and supplier are
 * made inactive at the end, and the order, receipt and return stay, named for the run.
 */
signedInAsOwnPerson(import.meta.filename);

/** Go says a receipt or a return settles in seconds; a worker that is down leaves it `stalled` after five minutes. */
const SETTLE_MS = 60_000;
const POLL = [1000, 2000, 3000];

const created = (answer: { body: unknown }, field: string): string => {
	const id = asRecord(answer.body)[field];
	if (typeof id !== 'string') throw new Error(`Go's answer holds no ${field}`);
	return id;
};

test('a receipt and a return settle on Go: Pending, then Received and Issued', async ({
	page,
	diag
}) => {
	test.setTimeout(180_000);
	await impersonate(page);
	let api: Api | undefined;
	let productId: string | undefined;
	let supplierId: string | undefined;
	try {
		const scope = await scopeFingerprint(page, '/settings/users');
		api = commandPerCall((h) => liveApi(page, scope, h));
		const opts = retryOptions();
		const call = (method: 'GET' | 'POST', path: string, body?: unknown) =>
			answered(api!, method, path, body, opts);
		const read = async (path: string) => asRecord((await call('GET', path)).body);

		// a document leaves `pending` when Inventory answers: wait for that, and say why when it did not end as hoped
		const settles = async (path: string, ends: 'received' | 'issued') => {
			let doc = await read(path);
			await expect
				.poll(
					async () => {
						doc = await read(path);
						return doc.status;
					},
					{ timeout: SETTLE_MS, intervals: POLL }
				)
				.not.toBe('pending');
			const failure = asRecord(doc.failure);
			expect(
				doc.status,
				`it ended ${String(doc.status)}${failure.code ? `: ${String(failure.code)}` : ''}`
			).toBe(ends);
			expect(doc.failure).toBeUndefined();
			return doc;
		};

		// the supplier (a manufacturer holds both licences) and one product on an active GST rate
		supplierId = created(
			await call('POST', '/api/v1/purchase/suppliers', {
				name: liveName('supplier'),
				kind: 'manufacturer',
				state_code: '03',
				drug_licence: 'LIVE-DL-1',
				mfg_licence: 'LIVE-MFG-1'
			}),
			'id'
		);
		const rates = (await read('/api/v1/company/gst-rates')).items as Array<{
			id: string;
			active: boolean;
		}>;
		const rate = rates.find((r) => r.active);
		if (!rate) throw new Error('the live company has no active GST rate');
		productId = created(
			await call('POST', '/api/v1/inventory/products', {
				sku: liveName('purchase-sku'),
				name: liveName('purchase-product'),
				dosage_form: 'Tablet',
				pack_size: '10 x 10',
				hsn_code: '30049099',
				gst_rate_id: rate.id,
				default_sale_rate_paise: 12_500
			}),
			'product_id'
		);

		// the order, placed: a receipt against it is what Go's over-receipt guard holds while it is pending
		const orderId = created(
			await call('POST', '/api/v1/purchase/orders', {
				supplier_id: supplierId,
				lines: [{ kind: 'product', item_id: productId, ordered_qty: 20, rate_paise: 8000 }]
			}),
			'id'
		);
		await call('POST', `/api/v1/purchase/orders/${orderId}/placements`, {});

		// goods in: the post only asks, Go answers the receipt it saved
		const year = new Date().getUTCFullYear() + 2;
		const posted = asRecord(
			(
				await call('POST', '/api/v1/purchase/goods-receipts', {
					supplier_id: supplierId,
					purchase_order_id: orderId,
					supplier_ref: liveName('challan'),
					received_on: new Date().toISOString().slice(0, 10),
					lines: [
						{
							kind: 'product',
							item_id: productId,
							po_line_no: 1,
							batch_number: liveName('purchase-batch'),
							mfg_date: `${year - 3}-01-01`,
							expiry_date: `${year}-12-31`,
							mrp_paise: 15_000,
							received_qty: 20
						}
					]
				})
			).body
		);
		expect(posted.status).toBe('pending');
		const receiptId = String(posted.id);
		const receipt = await settles(`/api/v1/purchase/goods-receipts/${receiptId}`, 'received');
		expect(receipt.stalled).toBe(false);

		// the stock came in: the batch the receipt made holds the twenty units
		const batches = (await read(`/api/v1/inventory/products/${productId}/batches`)).items as Array<{
			id: string;
			quantity_on_hand: number;
		}>;
		expect(batches).toHaveLength(1);
		expect(batches[0]!.quantity_on_hand).toBe(20);
		const batchId = batches[0]!.id;

		// goods back: only units set apart can go, so five are quarantined first
		await call('POST', `/api/v1/inventory/batches/${batchId}/movements`, {
			type: 'quarantine',
			quantity: 5,
			reason: 'Expired goods, to go back to the supplier'
		});
		const returned = asRecord(
			(
				await call('POST', '/api/v1/purchase/debit-notes', {
					supplier_id: supplierId,
					reason: 'expired',
					lines: [{ product_id: productId, batch_id: batchId, qty: 5 }]
				})
			).body
		);
		// Go answers a goods return Pending: only a short or rate-difference note needs nothing from Inventory
		expect(returned.status).toBe('pending');
		const noteId = String(returned.id);
		await settles(`/api/v1/purchase/debit-notes/${noteId}`, 'issued');

		// and the screens read what Go did
		await page.goto(`/purchase/receipts/${receiptId}`);
		await expect(page.getByTestId('receipt-status')).toHaveText('Received');
		await page.goto(`/purchase/returns/${noteId}`);
		await expect(page.getByTestId('debit-note-status')).toHaveText('Issued');
		expectClean(diag);
	} finally {
		// nothing is deleted: the product and the supplier are made inactive, so a rerun starts from the same state
		await cleanup('the purchase spec product', async () => {
			if (api && productId)
				await liveCalls(api).call('POST', `/api/v1/inventory/products/${productId}/deactivate`, {});
		});
		await cleanup('the purchase spec supplier', async () => {
			if (api && supplierId)
				await liveCalls(api).call(
					'POST',
					`/api/v1/purchase/suppliers/${supplierId}/deactivate`,
					{}
				);
		});
		await endImpersonation(page);
	}
});
