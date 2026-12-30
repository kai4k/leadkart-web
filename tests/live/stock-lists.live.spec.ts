import { randomUUID } from 'node:crypto';
import { asRecord, type Api, commandPerCall } from './api.ts';
import { liveCalls, openConsignmentNote } from './consignment-flow.ts';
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
 * The Stock and Dispatch lists against the real Go (W3 lists): every sort is accepted and said back, the filters find
 * what they name, the company-wide batch and movement registers hold the run's rows, and the three bulk actions reach
 * Go through the BFF with their command id (sending one id twice answers the first answer again, which a dropped
 * `X-Command-Id` would not: the second run would find nothing to change).
 *
 * The file makes what it lists (consignment-flow.ts), as the company (an impersonation session). Records are never
 * deleted: the run's product is left inactive.
 */
signedInAsOwnPerson(import.meta.filename);

/** Stock orders and the dispatch saga settle by event. */
const SETTLE = { timeout: 60_000, intervals: [1000, 2000, 3000] };

const PRODUCT_SORTS = [
	'created:desc',
	'name:asc',
	'on_hand:desc',
	'on_hand:asc',
	'nearest_expiry:asc',
	'stock_value:desc'
];
const BATCH_SORTS = ['expiry:asc', 'quantity:desc', 'received:desc'];
const MOVEMENT_SORTS = ['occurred:desc', 'occurred:asc'];
const DISPATCH_SORTS = ['created:desc', 'dispatched:desc', 'expected_delivery:asc'];

const rows = (body: Record<string, unknown>) => body.items as Array<Record<string, unknown>>;

test('the Stock and Dispatch lists sort, filter and bulk-change on Go', async ({ page, diag }) => {
	test.setTimeout(240_000);
	await impersonate(page);
	let api: Api | undefined;
	const made: { productId?: string } = {};
	try {
		const fingerprint = await scopeFingerprint(page, '/settings/users');
		api = commandPerCall((h) => liveApi(page, fingerprint, h));
		const calls = liveCalls(api);
		const { read } = calls;
		const { noteId } = await openConsignmentNote(calls, made, 'lists');
		const productId = made.productId!;
		const name = liveName('lists-product');
		// Go reads a medicine search from `search` (a batch number from `q`): an unread parameter is ignored, not refused
		const search = encodeURIComponent(name);

		// ── medicines ──
		for (const sort of PRODUCT_SORTS) {
			const answer = await read(`/api/v1/inventory/products?sort=${sort}&search=${search}`);
			expect(answer.sort, `products sort=${sort}`).toBe(sort);
		}
		const rate = (await read(`/api/v1/inventory/products/${productId}`)).gst_rate_bps;
		expect(rate, 'the product has its GST rate').not.toBeNull();
		const rates = rows(await read('/api/v1/company/gst-rates'));
		const rateId = String(rates.find((r) => r.active)!.id);
		await expect
			.poll(
				async () =>
					rows(
						await read(
							`/api/v1/inventory/products?search=${search}&dosage_form=Tablet&hsn=30049099&gst_rate=${rateId}`
						)
					).map((p) => p.id),
				SETTLE
			)
			// the run's name is its own: anything else in the answer means the search was not applied
			.toEqual([productId]);

		// ── batches and movements, company-wide ──
		for (const sort of BATCH_SORTS) {
			const answer = await read(`/api/v1/inventory/batches?sort=${sort}`);
			expect(answer.sort, `batches sort=${sort}`).toBe(sort);
		}
		const ownBatches = await read(
			`/api/v1/inventory/batches?q=${encodeURIComponent(liveName('lists-batch'))}&status=all`
		);
		expect(rows(ownBatches).map((b) => b.product_name)).toContain(name);
		for (const sort of MOVEMENT_SORTS) {
			const answer = await read(`/api/v1/inventory/movements?sort=${sort}`);
			expect(answer.sort, `movements sort=${sort}`).toBe(sort);
		}
		const newest = rows(await read('/api/v1/inventory/movements?type=inbound'));
		expect(newest.map((m) => m.product_name)).toContain(name);

		await page.goto('/inventory/batches?sort=received:desc');
		await expect(page.getByTestId('batches-list').getByText(name).first()).toBeVisible();
		await page.goto('/inventory/movements');
		await expect(page.getByTestId('movements-list').getByText(name).first()).toBeVisible();

		// ── dispatch: filters, then bulk mark dispatched ──
		for (const sort of DISPATCH_SORTS) {
			const answer = await read(`/api/v1/dispatch/consignment-notes?sort=${sort}`);
			expect(answer.sort, `consignment notes sort=${sort}`).toBe(sort);
		}
		const customer = encodeURIComponent(liveName('lists-customer'));
		const pending = rows(
			await read(`/api/v1/dispatch/consignment-notes?status=pending&customer=${customer}`)
		);
		expect(pending.map((n) => n.id)).toContain(noteId);

		const once = liveApi(page, fingerprint, { 'x-command-id': randomUUID() });
		const docket = liveName('lists-docket');
		const dispatch = () =>
			once('POST', '/api/v1/dispatch/consignment-notes/dispatches', {
				consignment_notes: [{ consignment_note_id: noteId, docket_number: docket }]
			});
		const asked = await dispatch();
		expect(asked.status).toBe(200);
		expect(asked.body).toMatchObject({ dispatched: 1, skipped: [] });
		expect((await dispatch()).body, 'the same command id replays').toEqual(asked.body);
		await expect
			.poll(async () => (await read(`/api/v1/dispatch/consignment-notes/${noteId}`)).status, SETTLE)
			.toBe('dispatched');
		const found = rows(
			await read(`/api/v1/dispatch/consignment-notes?docket=${encodeURIComponent(docket)}`)
		);
		expect(found.map((n) => n.id)).toContain(noteId);
		await page.goto('/dispatch/all?sort=dispatched:desc');
		await expect(
			page.getByTestId('consignment-notes-list').getByText(liveName('lists-customer'))
		).toBeVisible();

		// ── medicines: bulk deactivate and reactivate ──
		for (const change of ['deactivations', 'reactivations']) {
			const command = liveApi(page, fingerprint, { 'x-command-id': randomUUID() });
			const send = () =>
				command('POST', `/api/v1/inventory/products/${change}`, { product_ids: [productId] });
			const first = await send();
			expect(first.status, change).toBe(200);
			expect(asRecord(first.body), change).toMatchObject({ changed: 1, skipped: [] });
			expect((await send()).body, `${change}: the same command id replays`).toEqual(first.body);
		}
		expectClean(diag);
	} finally {
		// a product is never deleted: made inactive, so a rerun starts from the same state
		await cleanup('the stock lists spec product', async () => {
			if (api && made.productId)
				await liveCalls(api).call(
					'POST',
					`/api/v1/inventory/products/${made.productId}/deactivate`,
					{}
				);
		});
		await endImpersonation(page);
	}
});
