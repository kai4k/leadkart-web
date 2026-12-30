import { asRecord, type Api, commandPerCall } from './api.ts';
import { created, liveCalls } from './consignment-flow.ts';
import {
	cleanup,
	expect,
	expectClean,
	liveApi,
	liveName,
	livePhone,
	signedInAsOwnPerson,
	test
} from './live-spec-actions.ts';
import { endImpersonation, impersonate, scopeFingerprint } from './flows.ts';

/**
 * The company's advance rule and the stock gate against the real Go (w1 sales rules):
 *
 * - with `payment.advance_mode=none` an order confirms straight from `quotation_approved`, no receipt;
 * - with a fixed advance, confirm answers 409 `advance_not_met` with what is owed and what is paid;
 * - asking to reserve again for an order whose stock is held answers 409 `order_stock_not_short`.
 *
 * The advance is the run company's own setting, so the file puts back what it found (the live suite runs one worker).
 * Nothing is deleted: the orders and the customer stay, named for the run, and the product is made inactive.
 */
signedInAsOwnPerson(import.meta.filename);

const SETTLE_MS = 60_000;
const SETTINGS = '/api/v1/company/commerce-settings';
const ORDERS = '/api/v1/orders';

test('advance rule and stock gate', async ({ page, diag }) => {
	test.setTimeout(300_000);
	await impersonate(page);
	let api: Api | undefined;
	let productId: string | undefined;
	let restore: (() => Promise<unknown>) | undefined;
	try {
		const scope = await scopeFingerprint(page, '/settings/users');
		api = commandPerCall((h) => liveApi(page, scope, h));
		const { call, read } = liveCalls(api);

		const settings = async () => {
			const s = await read(SETTINGS);
			return { version: s.version, payment: asRecord(asRecord(s.policy).payment) };
		};
		const advance = async (advance_mode: unknown, advance_value: unknown) => {
			const { version } = await settings();
			const valued = advance_mode === 'percent' || advance_mode === 'fixed';
			await call('PATCH', SETTINGS, {
				expected_version: version,
				changes: { payment: { advance_mode, ...(valued ? { advance_value } : {}) } }
			});
		};
		const found = (await settings()).payment;
		restore = () => advance(found.advance_mode, found.advance_value);

		const rates = (await read('/api/v1/company/gst-rates')).items as Array<{
			id: string;
			active: boolean;
		}>;
		const rate = rates.find((r) => r.active);
		if (!rate) throw new Error('the live company has no active GST rate');
		productId = created(
			await call('POST', '/api/v1/inventory/products', {
				sku: liveName('rules-sku'),
				name: liveName('rules-product'),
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
			batch_number: liveName('rules-batch'),
			manufacture_date: `${nextYear - 3}-01-01T00:00:00Z`,
			expiry_month: `${nextYear}-12`,
			manufacturer_name: 'Live Pharma Works',
			manufacturing_licence_number: 'LIVE-MFG-1',
			mrp_paise: 15_000,
			purchase_price_paise: 8000,
			initial_quantity: 10
		});
		const leadId = created(
			await call('POST', '/api/v1/crm/leads', {
				contact_name: liveName('rules-customer'),
				city: 'Ludhiana',
				pincode: '141001',
				state_code: '03',
				phone_e164: livePhone('rules-customer')
			}),
			'id'
		);
		await call('PATCH', `/api/v1/crm/leads/${leadId}`, { address_line1: '12 Live Market Road' });
		const newOrder = async (): Promise<string> => {
			const quotationId = created(
				await call('POST', `${ORDERS}/quotations`, {
					customer_lead_id: leadId,
					items: [{ product_id: productId, quantity: 2 }]
				}),
				'quotation_id'
			);
			const orderId = created(
				await call('POST', `${ORDERS}/quotations/${quotationId}/approve`, {}),
				'order_id'
			);
			return `${ORDERS}/orders/${orderId}`;
		};

		// ── 1. no advance: confirm from quotation approved ──────────────
		await advance('none', 0);
		const credit = await newOrder();
		expect((await read(credit)).state).toBe('quotation_approved');
		await call('POST', `${credit}/confirm`, {});
		await expect
			.poll(async () => (await read(credit)).state, { timeout: SETTLE_MS })
			.toBe('confirmed');

		// ── 2. a held order is not short ────────────────────────────────
		await expect
			.poll(async () => asRecord((await read(credit)).stock).state, {
				message: 'the stock is held for the confirmed order',
				timeout: SETTLE_MS
			})
			.toBe('held');
		const again = await api('POST', `${credit}/stock-reservations`, {});
		expect(again.status).toBe(409);
		expect(asRecord(again.body).error).toBe('order_stock_not_short');

		// ── 3. a fixed advance: confirm says what is owed and paid ──────
		await advance('fixed', 10_000);
		const owing = await newOrder();
		// Orders takes the company's rule by event: confirm only once the order itself asks for the advance
		await expect
			.poll(async () => asRecord((await read(owing)).advance).required_paise, {
				message: 'the order asks the fixed advance',
				timeout: SETTLE_MS
			})
			.toBe(10_000);
		const refused = await api('POST', `${owing}/confirm`, {});
		expect(refused.status).toBe(409);
		expect(asRecord(refused.body)).toMatchObject({
			error: 'advance_not_met',
			required_paise: 10_000,
			paid_paise: 0
		});

		expectClean(diag);
	} finally {
		await cleanup('the sales rules spec advance setting', async () => {
			await restore?.();
		});
		await cleanup('the sales rules spec product', async () => {
			if (api && productId)
				await liveCalls(api).call('POST', `/api/v1/inventory/products/${productId}/deactivate`, {});
		});
		await endImpersonation(page);
	}
});
