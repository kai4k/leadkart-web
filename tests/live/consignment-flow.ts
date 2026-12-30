import { answered, asRecord, retryOptions, type Api } from './api.ts';
import { expect, liveName, livePhone } from './live-spec-actions.ts';

/**
 * A packed and invoiced order of the company, made through Go's own routes, and the consignment note its invoice
 * opened: what a dispatch spec needs before it can press anything. The caller holds an impersonation session.
 */

export const created = (answer: { body: unknown }, field: string): string => {
	const id = asRecord(answer.body)[field];
	if (typeof id !== 'string') throw new Error(`Go's answer holds no ${field}`);
	return id;
};

/** The calls of a flow spec: a write or read that must succeed, retried as the app retries. */
export function liveCalls(api: Api) {
	const opts = retryOptions();
	const call = (method: 'GET' | 'POST' | 'PATCH', path: string, body?: unknown) =>
		answered(api, method, path, body, opts);
	const read = async (path: string) => asRecord((await call('GET', path)).body);
	return { call, read };
}

/** Inventory holds a confirmed order's stock by event: Go refuses to pack it (409 order_stock_not_held) until then. */
export async function stockHeld(
	read: ReturnType<typeof liveCalls>['read'],
	orderPath: string
): Promise<void> {
	await expect
		.poll(async () => (await read(orderPath)).stock_state, {
			message: 'the stock is held for the confirmed order',
			timeout: 20_000
		})
		.toBe('held');
}

/**
 * `tag` names the run's records (`<run>-<tag>-sku`, ...): one per spec file, so two files of one run never clash.
 * `made.productId` is set as soon as the product exists, so the caller's cleanup reaches it after
 * any failure.
 */
export async function openConsignmentNote(
	{ call, read }: ReturnType<typeof liveCalls>,
	made: { productId?: string },
	tag: string
): Promise<{ orderPath: string; noteId: string }> {
	// the precondition the global setup provides, said clearly when it is not met (never a skip: that proves nothing)
	const caps = await read('/api/v1/auth/me/capabilities');
	const company = await read(`/api/v1/tenants/${String(caps.tenant_id)}`);
	expect(
		company.gst_number && asRecord(company.admin_address).state_code,
		'the live company has no GSTIN or state: the global setup (ensureSellingDetails, tests/live/live-company.ts) provisions them'
	).toBeTruthy();

	// stock: one product on an active GST rate, one batch holding ten units
	const rates = (await read('/api/v1/company/gst-rates')).items as Array<{
		id: string;
		active: boolean;
	}>;
	const rate = rates.find((r) => r.active);
	if (!rate) throw new Error('the live company has no active GST rate');
	made.productId = created(
		await call('POST', '/api/v1/inventory/products', {
			sku: liveName(`${tag}-sku`),
			name: liveName(`${tag}-product`),
			dosage_form: 'Tablet',
			pack_size: '10 x 10',
			hsn_code: '30049099',
			gst_rate_id: rate.id,
			default_sale_rate_paise: 12_500
		}),
		'product_id'
	);
	const nextYear = new Date().getUTCFullYear() + 2;
	await call('POST', `/api/v1/inventory/products/${made.productId}/batches`, {
		batch_number: liveName(`${tag}-batch`),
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
			contact_name: liveName(`${tag}-customer`),
			city: 'Ludhiana',
			pincode: '141001',
			state_code: '03',
			phone_e164: livePhone(`${tag}-customer`)
		}),
		'id'
	);
	// a customer's address is on its consignment note: Go refuses the dispatch without it (422 missing_field, address)
	await call('PATCH', `/api/v1/crm/leads/${leadId}`, { address_line1: '12 Live Market Road' });
	const quotationId = created(
		await call('POST', '/api/v1/orders/quotations', {
			customer_lead_id: leadId,
			items: [{ product_id: made.productId, quantity: 2 }]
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
	await stockHeld(read, orderPath);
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
	return { orderPath, noteId };
}
