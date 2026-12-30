import { randomUUID } from 'node:crypto';
import {
	BulkImportOpeningPayableRow,
	BulkImportSupplierRow
} from '../../src/lib/api/generated/openapi-zod.ts';
import { fake, fakeApplicationLine } from '../support/fake/playwright.ts';
import { answered, asRecord, retryOptions, type Api, commandPerCall } from './api.ts';
import { liveCalls, stockHeld } from './consignment-flow.ts';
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
import { callerOf, landSheet, rowOf } from './import-flows.ts';

/**
 * Customer and supplier credit against the real Go (apply-credit lane, web part 4). Go's figures are the truth here:
 * `credit_to_apply_paise` of a party's credits and `outstanding_paise` of its bills are read before and after every
 * step, never worked out on this side. What is covered, in the plan's words:
 *
 * - a receipt with no bills (all of it on the customer's account), and one over two bills;
 * - apply the account's credit to a bill, and undo it;
 * - a token receipt: held until its order is `token_paid`, applied once the order is invoiced;
 * - refund part of an advance, and undo the refund;
 * - cancel an order that holds a token, with both money choices (keep it as an advance, pay it back);
 * - cancel a held token receipt, with each choice Go offers for its order;
 * - a supplier payment that paid an opening bill, cancelled, the bill owing again;
 * - an import's credits applied (an on-account payment of the opening-bills sheet, set against its bill).
 *
 * The file makes everything it records (its own customers and suppliers, a product with one batch, orders taken to their
 * invoices through Go's own routes), as the company: an impersonation session, because operator scope is read-only
 * and a write is the company's own (this file's person may open a session and nothing else, people.ts). Nothing is
 * deleted: what the run recorded is cancelled afterwards where Go allows it, the product and the suppliers are made
 * inactive, and the customers and orders stay, named for the run.
 *
 * The company needs its GSTIN and state (Go refuses a quotation without them); the global setup gives the suite's
 * company both (`ensureSellingDetails`) and the test checks it.
 *
 * NOT RUN when written: the live suite needs the local API on a Go that holds the credit routes (leadkart-go main
 * 88d51328 or later). Run it with `npm run test:live` once that API is up.
 */
signedInAsOwnPerson(import.meta.filename);

const SETTLE_MS = 60_000;
const POLL = [500, 1000, 2000];
const TOKEN = 10_000;
const today = (): string => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

/** One bill a receipt or a credit is set against, and how much. */
const against = (kind: 'invoice' | 'opening', id: string, paise: number) =>
	fakeApplicationLine({ target_kind: kind, target_id: id, amount_paise: paise });

const created = (answer: { body: unknown }, field = 'id'): string => {
	const id = asRecord(answer.body)[field];
	if (typeof id !== 'string') throw new Error(`Go's answer holds no ${field}`);
	return id;
};

test('customer and supplier credit: figures before and after each step', async ({ page, diag }) => {
	test.setTimeout(600_000);
	await impersonate(page);
	let api: Api | undefined;
	let productId: string | undefined;
	const suppliers: string[] = [];
	/** every receipt and supplier payment the run made, to be cancelled afterwards when Go lets it */
	const receipts: string[] = [];
	const payments: string[] = [];
	try {
		const fingerprint = await scopeFingerprint(page, '/settings/users');
		api = commandPerCall((h) => liveApi(page, fingerprint, h));
		const opts = retryOptions();
		const call = (method: 'GET' | 'POST' | 'PATCH', path: string, body?: unknown) =>
			answered(api!, method, path, body, opts);
		const read = async (path: string) => asRecord((await call('GET', path)).body);
		// the command id Go wants on a write that must not run twice
		const withCommand = () => liveApi(page, fingerprint, { 'x-command-id': randomUUID() });
		const command = (method: 'POST', path: string, body: unknown) =>
			answered(withCommand(), method, path, body, opts);

		const O = '/api/v1/orders';
		const P = '/api/v1/purchase';
		const creditOf = async (side: 'customer' | 'supplier', id: string): Promise<number> => {
			const path =
				side === 'customer' ? `${O}/customers/${id}/credits` : `${P}/suppliers/${id}/credits`;
			return Number((await read(path)).credit_to_apply_paise);
		};
		const receivables = async (leadId: string) =>
			((await read(`${O}/receivables?customer_lead_id=${leadId}`)).items ?? []) as Array<
				Record<string, unknown>
			>;
		const outstandingOf = async (leadId: string, documentId: string): Promise<number> => {
			const row = (await receivables(leadId)).find((r) => r.document_id === documentId);
			return row ? Number(row.outstanding_paise) : 0;
		};
		const receiptOf = (id: string) => read(`${O}/receipts/${id}`);
		const poll = (what: string, read2: () => Promise<unknown>) =>
			expect.poll(read2, { message: what, timeout: SETTLE_MS, intervals: POLL });

		// the precondition the global setup provides, said clearly when it is not met (never a skip: that proves nothing)
		const caps = await read('/api/v1/auth/me/capabilities');
		const company = await read(`/api/v1/tenants/${String(caps.tenant_id)}`);
		expect(
			company.gst_number && asRecord(company.admin_address).state_code,
			'the live company has no GSTIN or state: the global setup (ensureSellingDetails, tests/live/live-company.ts) provisions them'
		).toBeTruthy();

		// stock for the orders: one product on an active GST rate, one batch holding plenty
		const rates = (await read('/api/v1/company/gst-rates')).items as Array<{
			id: string;
			active: boolean;
		}>;
		const rate = rates.find((r) => r.active);
		if (!rate) throw new Error('the live company has no active GST rate');
		productId = created(
			await call('POST', '/api/v1/inventory/products', {
				sku: liveName('credit-sku'),
				name: liveName('credit-product'),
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
			batch_number: liveName('credit-batch'),
			manufacture_date: `${nextYear - 3}-01-01T00:00:00Z`,
			expiry_month: `${nextYear}-12`,
			manufacturer_name: 'Live Pharma Works',
			manufacturing_licence_number: 'LIVE-MFG-1',
			mrp_paise: 15_000,
			purchase_price_paise: 8000,
			initial_quantity: 100
		});

		// ── helpers that make what a scenario needs ─────────────────────
		const newCustomer = async (what: string): Promise<string> => {
			const id = created(
				await call('POST', '/api/v1/crm/leads', {
					contact_name: liveName(`credit-${what}`),
					city: 'Ludhiana',
					pincode: '141001',
					state_code: '03',
					phone_e164: livePhone(`credit-${what}`)
				})
			);
			await call('PATCH', `/api/v1/crm/leads/${id}`, { address_line1: '12 Live Market Road' });
			return id;
		};
		/** a quotation approved into an order: waiting for its token */
		const newOrder = async (leadId: string): Promise<string> => {
			const quotationId = created(
				await call('POST', `${O}/quotations`, {
					customer_lead_id: leadId,
					items: [{ product_id: productId, quantity: 2 }]
				}),
				'quotation_id'
			);
			return created(await call('POST', `${O}/quotations/${quotationId}/approve`, {}), 'order_id');
		};
		const record = async (body: Record<string, unknown>): Promise<string> => {
			const id = created(
				await command('POST', `${O}/receipts`, { method: 'neft', received_on: today(), ...body })
			);
			receipts.push(id);
			return id;
		};
		/** the token: a receipt for the order, taken by the order by event */
		const payToken = async (leadId: string, orderId: string): Promise<string> => {
			const id = await record({
				customer_lead_id: leadId,
				order_id: orderId,
				method: 'cash',
				amount_paise: TOKEN
			});
			await poll(
				'the order takes the receipt as its token',
				async () => (await read(`${O}/orders/${orderId}`)).state
			).toBe('token_paid');
			await poll('the token is held for the order', async () => (await receiptOf(id)).earmark).toBe(
				'held'
			);
			return id;
		};
		/** an order taken to its invoice, its token applied to it: the invoice's id and what it still owes */
		const invoicedOrder = async (leadId: string) => {
			const orderId = await newOrder(leadId);
			const tokenId = await payToken(leadId, orderId);
			const orderPath = `${O}/orders/${orderId}`;
			await call('POST', `${orderPath}/confirm`, {});
			await stockHeld(read, orderPath);
			await call('POST', `${orderPath}/pack`, {
				carrier_name: 'Live Logistics',
				box_count: 1,
				weight_grams: 1000
			});
			await call('POST', `${orderPath}/invoice`, {});
			// invoiced until it is applied: the token leaves `held` when the invoice takes it
			await poll(
				'the invoice takes the token',
				async () => (await receiptOf(tokenId)).earmark
			).toBe('applied');
			let invoiceId = '';
			await poll('the invoice is on the customer\u2019s bills', async () => {
				const row = (await receivables(leadId)).find((r) => r.order_id === orderId);
				invoiceId = row ? String(row.document_id) : '';
				return invoiceId;
			}).not.toBe('');
			return { orderId, tokenId, invoiceId, owes: await outstandingOf(leadId, invoiceId) };
		};

		// ── 1. a receipt with no bills: all of it on the customer's account ──
		const onAccountLead = await newCustomer('account');
		expect(await creditOf('customer', onAccountLead)).toBe(0);
		const advanceId = await record({ customer_lead_id: onAccountLead, amount_paise: 50_000 });
		expect(await creditOf('customer', onAccountLead)).toBe(50_000);
		const advance = await receiptOf(advanceId);
		expect(advance.on_account_paise).toBe(50_000);

		// ── 2. refund part of the advance, and undo the refund ──────────
		await command('POST', `${O}/receipts/${advanceId}/refunds`, {
			amount_paise: 20_000,
			method: 'neft',
			reference: liveName('refund'),
			refunded_on: today()
		});
		expect(await creditOf('customer', onAccountLead)).toBe(30_000);
		const refunded = await receiptOf(advanceId);
		expect(refunded.refunded_paise).toBe(20_000);
		const refund = (refunded.refunds as Array<{ id: string; reverses_id?: string }>).find(
			(r) => !r.reverses_id
		);
		if (!refund) throw new Error('the receipt lists no refund after one was made');
		await command('POST', `${O}/advance-refunds/${refund.id}/reversals`, {
			reason: 'live spec: the refund was a mistake'
		});
		expect(await creditOf('customer', onAccountLead)).toBe(50_000);
		expect((await receiptOf(advanceId)).refunded_paise).toBe(0);

		// ── 3. a token: held until the order is invoiced, applied after ─
		// (`invoicedOrder` asserts both steps) and a bill the account's credit can be set against
		const bill = await invoicedOrder(onAccountLead);
		expect(bill.owes).toBeGreaterThan(0);

		// ── 4. apply the account's credit to the bill, and undo it ──────
		const credit = await creditOf('customer', onAccountLead);
		expect(credit).toBe(50_000);
		const put = Math.min(credit, bill.owes);
		await command('POST', `${O}/credit-applications`, {
			party_id: onAccountLead,
			source_kind: 'receipt',
			source_id: advanceId,
			applications: [against('invoice', bill.invoiceId, put)]
		});
		expect(await creditOf('customer', onAccountLead)).toBe(credit - put);
		expect(await outstandingOf(onAccountLead, bill.invoiceId)).toBe(bill.owes - put);
		const applications = (
			(await read(`${O}/credit-applications?source_id=${advanceId}`)).items as Array<{
				id: string;
				reverses_id?: string;
			}>
		).filter((a) => !a.reverses_id);
		expect(applications).toHaveLength(1);
		await command('POST', `${O}/credit-applications/${applications[0]!.id}/reversals`, {
			reason: 'live spec: applied to the wrong bill'
		});
		expect(await creditOf('customer', onAccountLead)).toBe(credit);
		expect(await outstandingOf(onAccountLead, bill.invoiceId)).toBe(bill.owes);

		// ── 5. a receipt over two bills ─────────────────────────────────
		const twoBillsLead = await newCustomer('two-bills');
		const first = await invoicedOrder(twoBillsLead);
		const second = await invoicedOrder(twoBillsLead);
		// the second is only part paid: Go says what each bill owes, the receipt covers the first and a little of the next
		const part = 5000;
		expect(second.owes).toBeGreaterThan(part);
		await record({
			customer_lead_id: twoBillsLead,
			amount_paise: first.owes + part,
			applications: [
				against('invoice', first.invoiceId, first.owes),
				against('invoice', second.invoiceId, part)
			]
		});
		expect(await outstandingOf(twoBillsLead, first.invoiceId)).toBe(0);
		expect(await outstandingOf(twoBillsLead, second.invoiceId)).toBe(second.owes - part);
		// all of it went against the bills: nothing is left on the account
		expect(await creditOf('customer', twoBillsLead)).toBe(0);

		// ── 6. cancel an order that holds a token: keep it as an advance ─
		const keepLead = await newCustomer('cancel-keep');
		const keepOrder = await newOrder(keepLead);
		await payToken(keepLead, keepOrder);
		expect(await creditOf('customer', keepLead)).toBe(0);
		await command('POST', `${O}/orders/${keepOrder}/cancel`, {
			reason: 'live spec: customer changed their mind',
			money: 'keep_as_advance'
		});
		await poll(
			'the order is cancelled',
			async () => (await read(`${O}/orders/${keepOrder}`)).state
		).toBe('cancelled');
		await poll('the token stays as an advance on the account', () =>
			creditOf('customer', keepLead)
		).toBe(TOKEN);

		// ── 7. cancel an order that holds a token: pay it back ──────────
		const refundLead = await newCustomer('cancel-refund');
		const refundOrder = await newOrder(refundLead);
		const refundToken = await payToken(refundLead, refundOrder);
		await command('POST', `${O}/orders/${refundOrder}/cancel`, {
			reason: 'live spec: customer changed their mind',
			money: 'refund',
			refund: { method: 'neft', reference: liveName('cancel-refund'), refunded_on: today() }
		});
		await poll(
			'the order is cancelled',
			async () => (await read(`${O}/orders/${refundOrder}`)).state
		).toBe('cancelled');
		await poll(
			'the token is paid back',
			async () => (await receiptOf(refundToken)).refunded_paise
		).toBe(TOKEN);
		expect(await creditOf('customer', refundLead)).toBe(0);

		// ── 8. cancel a held token receipt, with each choice Go offers ──
		for (const choice of ['back_to_quotation', 'keep', 'cancel_order'] as const) {
			const lead = await newCustomer(`receipt-${choice}`);
			const orderId = await newOrder(lead);
			const tokenId = await payToken(lead, orderId);
			if (choice === 'keep') {
				// keep is offered on a confirmed or packed order only; a token_paid one offers the other two
				await call('POST', `${O}/orders/${orderId}/confirm`, {});
				await poll(
					'the order is confirmed',
					async () => (await read(`${O}/orders/${orderId}`)).state
				).toBe('confirmed');
			}
			const offered = asRecord((await receiptOf(tokenId)).cancel);
			expect(offered.order_choices, `Go offers ${choice} for a held token receipt`).toContain(
				choice
			);
			await command('POST', `${O}/receipts/${tokenId}/cancellations`, {
				reason: `live spec: token entered by mistake (${choice})`,
				order: choice,
				// money goes with cancel_order only (422 errors.money not_allowed otherwise)
				...(choice === 'cancel_order' && offered.money ? { money: 'keep_as_advance' } : {})
			});
			await poll(`the receipt is cancelled (${choice})`, async () => {
				const r = await receiptOf(tokenId);
				return r.cancelled_at ? (asRecord(r.order_effect).status ?? 'applied') : 'open';
			}).toBe('applied');
			if (choice === 'cancel_order')
				await poll(
					'the order is cancelled with its token',
					async () => (await read(`${O}/orders/${orderId}`)).state
				).toBe('cancelled');
		}

		// ── 9. a supplier payment that paid an opening bill, cancelled ───
		// ── 10. an import's credits applied ─────────────────────────────
		const caller = await callerOf(page);
		const names = [liveName('credit-supplier-a'), liveName('credit-supplier-b')];
		const keys = names.map((n) => `${n}-key`);
		await landSheet(caller, 'suppliers', {
			file: `${liveName('credit-suppliers')}.xlsx`,
			rows: names.map((name, i) =>
				fake(BulkImportSupplierRow, {
					source_key: keys[i]!,
					name,
					kind: 'Packing',
					state: 'Punjab'
				})
			)
		});
		const supplierIdOf = async (name: string): Promise<string> => {
			const rows = (await read(`${P}/suppliers?q=${encodeURIComponent(name)}`)).items as Array<{
				id: string;
				name: string;
			}>;
			const row = rows.find((s) => s.name === name);
			if (!row) throw new Error(`the supplier ${name} did not land`);
			suppliers.push(row.id);
			return row.id;
		};
		const [supplierA, supplierB] = [await supplierIdOf(names[0]!), await supplierIdOf(names[1]!)];
		const payableOf = async (supplierId: string) => {
			const rows = (await read(`${P}/payables?supplier_id=${supplierId}`)).items as Array<{
				id: string;
				kind: string;
				outstanding_paise: number;
			}>;
			return rows.filter((r) => r.kind === 'opening_bill');
		};

		// B: an opening bill of ₹800, paid by a supplier payment, which is then cancelled
		const bills = await landSheet(caller, 'opening_payables', {
			file: `${liveName('credit-bills-b')}.xlsx`,
			rows: [
				fake(BulkImportOpeningPayableRow, {
					source_key: `${keys[1]}-bill`,
					party_key: keys[1]!,
					entry: 'Bill',
					bill_number: liveName('credit-bill-b'),
					bill_date: '2026-03-31',
					open_amount: '800'
				})
			]
		});
		expect(rowOf(bills).state).toBe('created');
		const [openingB] = await payableOf(supplierB);
		expect(openingB?.outstanding_paise).toBe(80_000);
		const paymentId = created(
			await command('POST', `${P}/payments`, {
				supplier_id: supplierB,
				amount_paise: 50_000,
				method: 'neft',
				reference: liveName('supplier-payment'),
				paid_on: today(),
				applications: [against('opening', openingB!.id, 50_000)]
			})
		);
		payments.push(paymentId);
		expect((await payableOf(supplierB))[0]!.outstanding_paise).toBe(30_000);
		expect(await creditOf('supplier', supplierB)).toBe(0);
		await command('POST', `${P}/payments/${paymentId}/cancellations`, {
			reason: 'live spec: paid the wrong supplier'
		});
		expect((await payableOf(supplierB))[0]!.outstanding_paise).toBe(80_000);
		expect((await read(`${P}/payments/${paymentId}`)).cancelled_at).toBeTruthy();

		// A: the Open bills sheet holds a bill of ₹1,000 and an on-account payment of ₹300 for the supplier; applying
		// the import's credits sets the payment against the bill (oldest first)
		const importRows = await landSheet(caller, 'opening_payables', {
			file: `${liveName('credit-bills-a')}.xlsx`,
			rows: [
				fake(BulkImportOpeningPayableRow, {
					source_key: `${keys[0]}-bill`,
					party_key: keys[0]!,
					entry: 'Bill',
					bill_number: liveName('credit-bill-a'),
					bill_date: '2026-03-31',
					open_amount: '1000'
				}),
				fake(BulkImportOpeningPayableRow, {
					source_key: `${keys[0]}-advance`,
					party_key: keys[0]!,
					entry: 'On-account payment',
					bill_number: liveName('credit-advance-a'),
					bill_date: '2026-03-30',
					open_amount: '-300'
				})
			]
		});
		expect(importRows.results.map((r) => r.state)).toEqual(['created', 'created']);
		expect(await creditOf('supplier', supplierA)).toBe(30_000);
		const billA = (await payableOf(supplierA)).find((r) => r.outstanding_paise > 0);
		expect(billA?.outstanding_paise).toBe(100_000);
		const proposals = asRecord(
			(await read(`${P}/imports/${importRows.import_id}/credit-application-proposals`)) as unknown
		);
		expect(asRecord(proposals.totals).amount_paise).toBe(30_000);
		const confirmed = asRecord(
			(
				await command('POST', `${P}/imports/${importRows.import_id}/credit-applications`, {
					fingerprint: proposals.fingerprint
				})
			).body
		);
		expect(confirmed.amount_paise).toBe(30_000);
		expect(confirmed.skipped).toEqual([]);
		expect(await creditOf('supplier', supplierA)).toBe(0);
		expect((await payableOf(supplierA)).find((r) => r.id === billA!.id)?.outstanding_paise).toBe(
			70_000
		);

		expectClean(diag);
	} finally {
		// what the run recorded is cancelled and nothing is deleted. `call` throws on a refusal, so `cleanup` reports it;
		// what Go cannot cancel is read first and stays, named for the run
		for (const id of receipts)
			await cleanup(`the credit spec receipt ${id}`, async () => {
				const { call, read } = liveCalls(api!);
				const path = `/api/v1/orders/receipts/${id}`;
				const receipt = await read(path);
				// cancelled already, or its money is on bills or paid back
				if (receipt.cancelled_at || Number(receipt.on_account_paise) < Number(receipt.amount_paise))
					return;
				// a token still held needs a word to its order: one that keeps the order where Go offers it, and
				// cancel_order needs a word on the money too
				const offered = asRecord(receipt.cancel);
				const choices = (offered.order_choices ?? []) as string[];
				const order = choices.find((c) => c !== 'cancel_order') ?? choices[0];
				await call('POST', `${path}/cancellations`, {
					reason: 'live spec cleanup',
					...(order && { order }),
					...(order === 'cancel_order' && offered.money ? { money: 'keep_as_advance' } : {})
				});
			});
		for (const id of payments)
			await cleanup(`the credit spec payment ${id}`, async () => {
				const { call, read } = liveCalls(api!);
				const path = `/api/v1/purchase/payments/${id}`;
				if ((await read(path)).cancelled_at) return;
				await call('POST', `${path}/cancellations`, { reason: 'live spec cleanup' });
			});
		await cleanup('the credit spec product', async () => {
			if (api && productId)
				await liveCalls(api).call('POST', `/api/v1/inventory/products/${productId}/deactivate`, {});
		});
		for (const id of suppliers)
			await cleanup(`the credit spec supplier ${id}`, async () => {
				await liveCalls(api!).call('POST', `/api/v1/purchase/suppliers/${id}/deactivate`, {});
			});
		await endImpersonation(page);
	}
});
