import { answered, asRecord, retryOptions } from './api.ts';
import { expect, expectClean, liveApi, signedInAsOwnPerson, test } from './helpers.ts';
import { endImpersonation, impersonate, scopeFingerprint } from './flows.ts';

/**
 * Dispatch is a saga against the real Go (X4E-4): pressing Dispatch on a packed and invoiced order answers the note
 * `dispatching`, and Go's Orders and Inventory settle it `dispatched` by event, the order reading `dispatched` with it.
 * The file takes an order of the company that is confirmed, packed or invoiced (the first it finds, oldest state first),
 * does the steps it still lacks (pack, invoice), dispatches it and polls the note until it settles. It needs such an
 * order with its stock held in the live company; with none it says so and skips. The one real change it makes is that
 * order's own dispatch (the stock leaves), so the order is spent: run it against a company with orders to spare.
 *
 * Acts as the company (an impersonation session, the BFF's `lk_imp`): operator scope is read-only, and a write is
 * the company's own. This file's person may open a session and nothing else across companies (people.ts).
 */
signedInAsOwnPerson(import.meta.filename);

const STARTS = ['invoiced', 'packed', 'confirmed'] as const;
/** Go says a dispatch settles in seconds; a worker that is down leaves it `stalled` after five minutes. */
const SETTLE_MS = 60_000;

test('pack, invoice and dispatch settle on Go: Dispatching, then Dispatched, and the order reads dispatched', async ({
	page,
	diag
}) => {
	test.setTimeout(180_000);
	await impersonate(page);
	try {
		const api = liveApi(page, await scopeFingerprint(page, '/settings/users'));
		const opts = retryOptions();
		const read = async (path: string) =>
			asRecord((await answered(api, 'GET', path, undefined, opts)).body);

		let order: Record<string, unknown> | undefined;
		for (const state of STARTS) {
			const list = await read(`/api/v1/orders/orders?status=${state}&page_size=1`);
			const first = (list.items as Array<Record<string, unknown>> | undefined)?.[0];
			if (first) {
				order = first;
				break;
			}
		}
		test.skip(
			order === undefined,
			'the live company has no confirmed, packed or invoiced order to dispatch'
		);
		const id = String(order!.id);

		if (order!.state === 'confirmed') {
			await answered(
				api,
				'POST',
				`/api/v1/orders/orders/${id}/pack`,
				{ carrier_name: 'Live Logistics', box_count: 1, weight_grams: 1000 },
				opts
			);
		}
		if (order!.state !== 'invoiced')
			await answered(api, 'POST', `/api/v1/orders/orders/${id}/invoice`, {}, opts);

		const noteId = String((await read(`/api/v1/orders/orders/${id}`)).consignment_note_id);
		const notePath = `/api/v1/dispatch/consignment-notes/${noteId}`;

		// the press only asks: Go answers the note as it reads, `dispatching` (never `dispatched` on the POST)
		const pressed = asRecord(
			(
				await answered(
					api,
					'POST',
					`${notePath}/dispatch`,
					{ docket_number: `LIVE-${Date.now()}` },
					opts
				)
			).body
		);
		expect(['dispatching', 'dispatched']).toContain(pressed.status);

		// the note settles by event: poll it until it leaves `dispatching`
		await expect
			.poll(async () => (await read(notePath)).status, {
				timeout: SETTLE_MS,
				intervals: [1000, 2000, 3000]
			})
			.toBe('dispatched');
		expect((await read(notePath)).dispatch_failure).toBeUndefined();

		// the order moved with it
		await expect
			.poll(async () => (await read(`/api/v1/orders/orders/${id}`)).state, {
				timeout: SETTLE_MS,
				intervals: [1000, 2000, 3000]
			})
			.toBe('dispatched');

		// and the screen reads what Go did
		await page.goto(`/dispatch/all/${noteId}`);
		await expect(page.getByTestId('consignment-note-detail')).toContainText('Dispatched');
		expectClean(diag);
	} finally {
		await endImpersonation(page);
	}
});
