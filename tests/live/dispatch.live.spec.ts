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

test('a dispatch settles on Go: Dispatching, then Dispatched, and the order reads dispatched', async ({
	page,
	diag
}) => {
	test.setTimeout(180_000);
	await impersonate(page);
	let api: Api | undefined;
	const made: { productId?: string } = {};
	try {
		const scope = await scopeFingerprint(page, '/settings/users');
		api = commandPerCall((h) => liveApi(page, scope, h));
		const calls = liveCalls(api);
		const { call, read } = calls;
		const { orderPath, noteId } = await openConsignmentNote(calls, made, 'dispatch');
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
