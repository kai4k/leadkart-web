import { answered, asRecord, retryOptions, type Api } from './api.ts';
import {
	cleanup,
	expect,
	expectClean,
	liveApi,
	liveName,
	livePhone,
	signedInAsOwnPerson,
	test
} from './helpers.ts';
import { endImpersonation, impersonate, scopeFingerprint } from './flows.ts';

/**
 * Dispatch is a saga against the real Go (X4E-4): pressing Dispatch on a packed and invoiced order answers the note
 * `dispatching`, and Go's Orders and Inventory settle it `dispatched` by event, the order reading `dispatched` with it.
 *
 * The file makes everything it dispatches, so it needs no data of its own on the database and never spends anyone
 * else's: a product with one batch holding stock, a customer, and an order taken from its quotation to its invoice
 * through Go's own routes, as the company (an impersonation session: operator scope is read-only and a write is the
 * company's own; this file's person may open a session and nothing else across companies, people.ts). Records are never
 * deleted: the run's product is made inactive at the end, and the order and customer stay, named for the run.
 *
 * The company needs its GSTIN and state: Go refuses the quotation without them (the supply's tax is worked out from
 * them). The global setup gives the suite's company both (`ensureSellingDetails`); the test checks it and fails saying so.
 */
signedInAsOwnPerson(import.meta.filename);

/** Go says a dispatch settles in seconds; a worker that is down leaves it `stalled` after five minutes. */
const SETTLE_MS = 60_000;
const POLL = [1000, 2000, 3000];

const created = (answer: { body: unknown }, field: string): string => {
	const id = asRecord(answer.body)[field];
	if (typeof id !== 'string') throw new Error(`Go's answer holds no ${field}`);
	return id;
};

test('a dispatch settles on Go: Dispatching, then Dispatched, and the order reads dispatched', async ({
	page,
	diag
}) => {
	test.setTimeout(180_000);
	await impersonate(page);
	let api: Api | undefined;
	let productId: string | undefined;
	try {
		api = liveApi(page, await scopeFingerprint(page, '/settings/users'));
		const opts = retryOptions();
		const call = (method: 'GET' | 'POST' | 'PATCH', path: string, body?: unknown) =>
			answered(api!, method, path, body, opts);
		const read = async (path: string) => asRecord((await call('GET', path)).body);

		// the precondition the global setup provides, said clearly when it is not met (never a skip: that proves nothing)
		const caps = await read('/api/v1/auth/me/capabilities');
		const company = await read(`/api/v1/tenants/${String(caps.tenant_id)}`);
		expect(
			company.gst_number && asRecord(company.admin_address).state_code,
			'the live company has no GSTIN or state: the global setup (ensureSellingDetails, tests/live/company.ts) provisions them'
		).toBeTruthy();

		// stock: one product on an active GST rate, one batch holding ten units
		const rates = (await read('/api/v1/company/gst-rates')).items as Array<{
			id: string;
			active: boolean;
		}>;
		const rate = rates.find((r) => r.active);
		if (!rate) throw new Error('the live company has no active GST rate');
		productId = created(
			await call('POST', '/api/v1/inventory/products', {
				sku: liveName('dispatch-sku'),
				name: liveName('dispatch-product'),
				dosage_form: 'Tablet',
				pack_size: '10 x 10',
				hsn_code: '30049099',
				gst_rate_id: rate.id,
				default_sale_rate_paise: 12_500
			}),
			'product_id'
		);
		const nextYear = new Date().getUTCFullYear() + 2;
		await call('POST', `/api/v1/inventory/products/${productId}/batches`, {
			batch_number: liveName('dispatch-batch'),
			manufacture_date: `${nextYear - 3}-01-01T00:00:00Z`,
			expiry_month: `${nextYear}-12`,
			manufacturer_name: 'Live Pharma Works',
			manufacturing_licence_number: 'LIVE-MFG-1',
			mrp_paise: 15_000,
			purchase_price_paise: 8000,
			initial_quantity: 10
		});

		// the customer, and the order: quotation, approval, token, confirmation, packing, invoice
		const leadId = created(
			await call('POST', '/api/v1/crm/leads', {
				contact_name: liveName('customer'),
				city: 'Ludhiana',
				pincode: '141001',
				state_code: '03',
				phone_e164: livePhone('customer')
			}),
			'id'
		);
		// a customer's address is on its consignment note: Go refuses the dispatch without it (422 missing_field, address)
		await call('PATCH', `/api/v1/crm/leads/${leadId}`, { address_line1: '12 Live Market Road' });
		const quotationId = created(
			await call('POST', '/api/v1/orders/quotations', {
				customer_lead_id: leadId,
				items: [{ product_id: productId, quantity: 2 }]
			}),
			'quotation_id'
		);
		const orderId = created(
			await call('POST', `/api/v1/orders/quotations/${quotationId}/approve`, {}),
			'order_id'
		);
		const orderPath = `/api/v1/orders/orders/${orderId}`;
		// the token is a receipt for the order; the order takes it by event (`token_paid`), so confirm waits for that
		await call('POST', '/api/v1/orders/receipts', {
			customer_lead_id: leadId,
			order_id: orderId,
			method: 'cash',
			amount_paise: 10_000,
			received_on: new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
		});
		await expect
			.poll(async () => (await read(orderPath)).state, {
				message: 'the order takes the receipt as its token',
				timeout: 20_000
			})
			.toBe('token_paid');
		await call('POST', `${orderPath}/confirm`, {});
		await call('POST', `${orderPath}/pack`, {
			carrier_name: 'Live Logistics',
			box_count: 1,
			weight_grams: 1000
		});
		await call('POST', `${orderPath}/invoice`, {});

		// dispatch opens the order's consignment note from the invoice's event: read the order until it names it
		let noteId = '';
		await expect
			.poll(
				async () => {
					const id = (await read(orderPath)).consignment_note_id;
					noteId = typeof id === 'string' ? id : '';
					return noteId;
				},
				{
					message: "the order's consignment note, opened from the invoice's event",
					timeout: 20_000
				}
			)
			.not.toBe('');
		const notePath = `/api/v1/dispatch/consignment-notes/${noteId}`;

		// the press only asks: Go answers the note as it reads, `dispatching`
		const pressed = asRecord(
			(await call('POST', `${notePath}/dispatch`, { docket_number: liveName('docket') })).body
		);
		expect(pressed.status).toBe('dispatching');

		// the note settles by event: wait until it leaves `dispatching`, and say why when it did not dispatch
		let settled = await read(notePath);
		await expect
			.poll(
				async () => {
					settled = await read(notePath);
					return settled.status;
				},
				{ timeout: SETTLE_MS, intervals: POLL }
			)
			.not.toBe('dispatching');
		const failure = asRecord(settled.dispatch_failure);
		expect(
			settled.status,
			`the dispatch ended ${String(settled.status)}${failure.code ? `: ${String(failure.code)}` : ''}`
		).toBe('dispatched');
		expect(settled.dispatch_failure).toBeUndefined();

		// the order moved with it
		await expect
			.poll(async () => (await read(orderPath)).state, { timeout: SETTLE_MS, intervals: POLL })
			.toBe('dispatched');

		// and the screen reads what Go did
		await page.goto(`/dispatch/all/${noteId}`);
		await expect(page.getByTestId('consignment-note-detail')).toContainText('Dispatched');
		expectClean(diag);
	} finally {
		// a product is never deleted: made inactive, so a rerun starts from the same state
		await cleanup('the dispatch spec product', async () => {
			if (api && productId)
				await api('POST', `/api/v1/inventory/products/${productId}/deactivate`, {});
		});
		await endImpersonation(page);
	}
});
