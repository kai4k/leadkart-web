/**
 * Dispatch (consignment notes): the gateway speaks Go's names (`/dispatch/consignment-notes`, the four transitions,
 * ADR 0074 answers) and the view-model offers only the steps Go's domain allows.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	getConsignmentNote,
	listConsignmentNotes,
	markDelivered,
	markDispatched,
	markFailed,
	markInTransit,
	recordEwayBill
} from '#lib/features/dispatch/api.ts';
import {
	markDispatchedSchema,
	markFailedSchema,
	recordEwayBillSchema
} from '#lib/features/dispatch/schemas.ts';
import {
	canRetryDispatch,
	consignmentStatus,
	DISPATCH_EMPTY,
	dispatchBlockedByEway,
	dispatchFailure,
	dispatchListParams,
	ewayTray,
	DISPATCH_VIEWS,
	dispatchViewStatus,
	formatWeight,
	nextTransitions,
	noteActions,
	noteRow,
	noteTitle,
	stampLines,
	transitionLabel,
	repackLine,
	withdrawnTray
} from '#lib/features/dispatch/view-models.ts';
import { codeCopy } from '#lib/api/code-copy.ts';
import { FAKE_NOW } from '../../../support/fake/index.ts';
import { fakeConsignmentNote } from '../../../support/fake/vitest.ts';

afterEach(() => vi.unstubAllGlobals());

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const note = (over: Record<string, unknown> = {}) =>
	fakeConsignmentNote({
		id: U(1),
		order_number_display: 'SO-0412',
		customer_name: 'Gupta Pharma',
		status: 'pending',
		carrier_name: 'VRL Logistics',
		box_count: 3,
		weight_grams: 12_500,
		...over
	});
const call = (f: ReturnType<typeof vi.fn>, i = 0) => ({
	url: new URL(String(f.mock.calls[i]![0]), 'http://x'),
	init: f.mock.calls[i]![1] as RequestInit | undefined
});

describe('gateway', () => {
	it('one note: GET /dispatch/consignment-notes/{id}, read strictly', async () => {
		const f = vi.fn().mockResolvedValue(json(note()));
		vi.stubGlobal('fetch', f);
		const out = await getConsignmentNote(U(1));
		expect(call(f).url.pathname).toBe(`/api/v1/dispatch/consignment-notes/${U(1)}`);
		expect(out.carrier_name).toBe('VRL Logistics');
	});

	it('the list sends the status and the cursor (drafted contract C-3)', async () => {
		const f = vi
			.fn()
			.mockResolvedValue(json({ items: [note()], has_more: true, next_cursor: 'c2' }));
		vi.stubGlobal('fetch', f);
		const page = await listConsignmentNotes({ status: 'in_transit', cursor: 'c1' });
		expect(Object.fromEntries(call(f).url.searchParams)).toEqual({
			status: 'in_transit',
			cursor: 'c1'
		});
		expect(page).toMatchObject({ has_more: true, next_cursor: 'c2' });
		expect(page.items).toHaveLength(1);
	});

	it('the list refuses an applied sort the contract does not name', async () => {
		const f = vi.fn().mockResolvedValue(json({ items: [], has_more: false, sort: 'carrier:asc' }));
		vi.stubGlobal('fetch', f);
		await expect(listConsignmentNotes({})).rejects.toThrow();
	});

	it.each([
		['dispatch', () => markDispatched(U(1), 'DKT-9001', 'c1'), { docket_number: 'DKT-9001' }],
		['in-transit', () => markInTransit(U(1), 'c1'), {}],
		['delivered', () => markDelivered(U(1), 'c1'), {}],
		[
			'failed',
			() => markFailed(U(1), 'Consignee shop closed', 'c1'),
			{ reason: 'Consignee shop closed' }
		]
	])('%s POSTs its body and answers the note (ADR 0074: 200)', async (step, run, body) => {
		const f = vi.fn().mockResolvedValue(json(note({ status: 'dispatched' })));
		vi.stubGlobal('fetch', f);
		const out = await run();
		expect(call(f).url.pathname).toBe(`/api/v1/dispatch/consignment-notes/${U(1)}/${step}`);
		expect(call(f).init?.method).toBe('POST');
		expect(JSON.parse(String(call(f).init?.body))).toEqual(body);
		expect(out?.status).toBe('dispatched');
	});

	it('an e-way bill is PUT on the note', async () => {
		const f = vi.fn().mockResolvedValue(json(note()));
		vi.stubGlobal('fetch', f);
		const body = { number: '123456789012', date: '2026-12-24', valid_until: '2026-12-25' };
		await recordEwayBill(U(1), body);
		expect(call(f).url.pathname).toBe(`/api/v1/dispatch/consignment-notes/${U(1)}/eway-bills`);
		expect(call(f).init?.method).toBe('PUT');
		expect(JSON.parse(String(call(f).init?.body))).toEqual(body);
	});

	it('a 204 (the caller cannot read the note) is null, not a crash', async () => {
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
		expect(await markInTransit(U(1), 'c1')).toBeNull();
	});
});

describe('request schemas', () => {
	it('a docket is required, trimmed and at most 100 characters', () => {
		expect(markDispatchedSchema.safeParse({ docket_number: '  DKT-1 ' }).data).toEqual({
			docket_number: 'DKT-1'
		});
		expect(markDispatchedSchema.safeParse({ docket_number: '   ' }).success).toBe(false);
		expect(markDispatchedSchema.safeParse({ docket_number: 'x'.repeat(101) }).success).toBe(false);
	});

	it('a failure needs a reason, at most 1000 characters (Go: reason_too_long)', () => {
		expect(markFailedSchema.safeParse({ reason: '' }).success).toBe(false);
		expect(markFailedSchema.safeParse({ reason: 'x'.repeat(1001) }).success).toBe(false);
		expect(markFailedSchema.safeParse({ reason: 'Road blocked' }).success).toBe(true);
	});
});

describe('view-model', () => {
	it("offers only the steps Go's domain allows", () => {
		expect(nextTransitions('pending')).toEqual(['dispatch']);
		expect(nextTransitions('dispatching')).toEqual([]);
		expect(nextTransitions('dispatch_failed')).toEqual(['dispatch']);
		expect(nextTransitions('dispatched')).toEqual(['in_transit', 'delivered', 'failed']);
		expect(nextTransitions('in_transit')).toEqual(['delivered', 'failed']);
		expect(nextTransitions('delivered')).toEqual([]);
		expect(nextTransitions('failed')).toEqual([]);
	});

	it('labels, badges and weights read like people say them', () => {
		expect(transitionLabel('in_transit')).toBe('Mark in transit');
		expect(consignmentStatus('failed')).toEqual({ label: 'Failed', variant: 'danger' });
		expect(consignmentStatus('delivered').variant).toBe('success');
		// the order went back to quotation: never dispatched, nothing to do by hand
		expect(consignmentStatus('withdrawn')).toEqual({ label: 'Withdrawn', variant: 'neutral' });
		expect(nextTransitions('withdrawn')).toEqual([]);
		expect(consignmentStatus('dispatching')).toEqual({ label: 'Dispatching', variant: 'info' });
		expect(consignmentStatus('dispatch_failed')).toEqual({
			label: 'Dispatch failed',
			variant: 'danger'
		});
		expect(formatWeight(750)).toBe('750 g');
		expect(formatWeight(12500)).toBe('12.5 kg');
		expect(formatWeight(2000)).toBe('2 kg');
	});

	it('the section nav: All, then each status in the order a note walks them, each sent as Go names it', () => {
		expect(DISPATCH_VIEWS.map((v) => v.id)).toEqual([
			'all',
			'pending',
			'dispatch-failed',
			'dispatched',
			'in-transit',
			'delivered',
			'failed',
			'withdrawn'
		]);
		expect(dispatchViewStatus('all')).toBeUndefined();
		expect(dispatchViewStatus('in-transit')).toBe('in_transit');
		expect(dispatchViewStatus('dispatch-failed')).toBe('dispatch_failed');
		for (const v of DISPATCH_VIEWS) expect(DISPATCH_EMPTY[v.id].title).toBeTruthy();
	});

	it('the footer: ONE main step, failing at its start, the others beside the main one', () => {
		expect(noteActions('pending')).toEqual({ main: 'dispatch', others: [], fail: false });
		expect(noteActions('dispatching')).toEqual({ main: undefined, others: [], fail: false });
		expect(noteActions('dispatch_failed')).toEqual({ main: 'dispatch', others: [], fail: false });
		expect(noteActions('dispatched')).toEqual({
			main: 'delivered',
			others: ['in_transit'],
			fail: true
		});
		expect(noteActions('in_transit')).toEqual({ main: 'delivered', others: [], fail: true });
		expect(noteActions('delivered')).toEqual({ main: undefined, others: [], fail: false });
		expect(noteActions('failed')).toEqual({ main: undefined, others: [], fail: false });
	});

	it("a row is titled by the order and its customer (Go's own fields), then the carrier, docket and load", () => {
		expect(noteRow(note({ docket_number: 'DKT-1' }) as never)).toMatchObject({
			title: 'SO-0412 · Gupta Pharma',
			sub: 'VRL Logistics · DKT-1 · 3 boxes · 12.5 kg',
			statusLabel: 'Pending',
			statusVariant: 'warning'
		});
		expect(noteRow(note({ box_count: 1 }) as never).sub).toBe(
			'VRL Logistics · No docket yet · 1 box · 12.5 kg'
		);
	});

	it('a note whose lead is gone is titled by its order alone; one with neither by its carrier', () => {
		expect(noteTitle(note({ customer_name: '' }) as never)).toBe('SO-0412');
		expect(noteTitle(note({ customer_name: '', order_number_display: '' }) as never)).toBe(
			'VRL Logistics'
		);
	});

	it('the timeline lists only the moments reached, in order', () => {
		const lines = stampLines({
			...note({
				status: 'delivered',
				dispatched_at: '2026-11-21T08:00:00Z',
				in_transit_at: '2026-11-21T14:00:00Z',
				delivered_at: '2026-11-23T11:00:00Z'
			})
		} as never);
		expect(lines.map((l) => l.key)).toEqual([
			'created',
			'packed',
			'dispatched',
			'in_transit',
			'delivered'
		]);
		expect(stampLines(note() as never).map((l) => l.key)).toEqual(['created', 'packed']);
	});
});

describe('a withdrawn note and a second packing', () => {
	it('withdrawn has no next step, its own view and the date it was withdrawn', () => {
		expect(nextTransitions('withdrawn')).toEqual([]);
		expect(noteActions('withdrawn')).toEqual({ main: undefined, others: [], fail: false });
		expect(DISPATCH_VIEWS.at(-1)).toMatchObject({ id: 'withdrawn', label: 'Withdrawn' });
		expect(dispatchViewStatus('withdrawn')).toBe('withdrawn');
		expect(DISPATCH_EMPTY.withdrawn).toEqual({
			title: 'No withdrawn notes',
			description: 'A note is here when its order went back to its quotation before dispatch.'
		});
		const withdrawn = note({ status: 'withdrawn', withdrawn_at: '2026-12-10T09:00:00Z' });
		expect(withdrawnTray(withdrawn)).toBe(
			'Withdrawn 10 Dec 2026. Its order went back to its quotation, so it must not leave. Packing the order again opens this note again.'
		);
		expect(stampLines(withdrawn as never).map((l) => l.key)).toEqual([
			'created',
			'packed',
			'withdrawn'
		]);
		expect(withdrawnTray(note({ status: 'pending' }) as never)).toBeNull();
	});

	it('names the second packing from pending_repack, without replacing the first', () => {
		const repacked = Object.assign(
			{ packed_at: '2026-12-11T10:30:00Z', carrier_name: 'Gati' },
			{ box_count: 2, weight_grams: 8_000 }
		);
		const running = note({ status: 'dispatching', pending_repack: repacked });
		expect(repackLine(running)).toMatch(
			/^Packed again at .+: 2 boxes, 8 kg, Gati\. Used if this dispatch does not go through\.$/
		);
		// on a dispatched or failed note it is a record: the line alone
		for (const status of ['dispatched', 'failed'] as const)
			expect(repackLine(note({ status, pending_repack: repacked }))).toMatch(/Gati\.$/);
		expect(repackLine(note({ status: 'pending', pending_repack: undefined }))).toBeNull();
		// the first packing stays: the carrier and boxes of the note itself are untouched
		expect(noteRow(running).sub).toContain('VRL Logistics');
	});
});

describe('the dispatch saga (X4E-4)', () => {
	it('the fake note of each saga status carries what Go sends with it', () => {
		expect(fakeConsignmentNote({ status: 'dispatching' }).dispatch_requested_at).toBeTruthy();
		const failed = fakeConsignmentNote({ status: 'dispatch_failed' });
		expect(failed.dispatch_failure?.code).toBeTruthy();
		expect(failed.dispatched_at).toBeUndefined();
		expect(fakeConsignmentNote({ status: 'dispatched' }).dispatch_failure).toBeUndefined();
	});

	it('a fake dispatching note is as old as Go says it is stalled: asked a minute or two ago, or five minutes and more', () => {
		const age = (n: { dispatch_requested_at?: string }) =>
			FAKE_NOW - Date.parse(n.dispatch_requested_at!);
		const fresh = fakeConsignmentNote({ status: 'dispatching' });
		expect(age(fresh)).toBeLessThan(5 * 60_000);
		expect(fresh.stalled).toBeUndefined();
		const stalled = fakeConsignmentNote({ status: 'dispatching', stalled: true });
		expect(age(stalled)).toBeGreaterThanOrEqual(5 * 60_000);
		const old = fakeConsignmentNote({
			status: 'dispatching',
			dispatch_requested_at: new Date(FAKE_NOW - 20 * 60_000).toISOString()
		});
		expect(old.stalled).toBe(true);
	});

	const AT = '2026-12-13T09:30:00Z';

	it.each([
		['order_not_invoiced', /no invoice yet/],
		['order_not_dispatchable', /can't be dispatched in its current state/],
		['order_stock_not_held', /stock is not held yet/],
		['order_stock_mismatch', /doesn't match the quantities/],
		['order_stock_expired', /past its expiry date/],
		['payment_gate_not_met', /Payment due before dispatch/]
	])('a failed dispatch says %s in words, and when', (code, words) => {
		const out = dispatchFailure(
			note({ status: 'dispatch_failed', dispatch_failure: { code, failed_at: AT } }) as never
		);
		expect(out?.code).toBe(code);
		expect(codeCopy(out?.code)).toMatch(words);
		expect(out?.at).toBe(AT);
	});

	it('has no failure to show on a note that did not fail its dispatch', () => {
		expect(dispatchFailure(note() as never)).toBeNull();
		expect(dispatchFailure(note({ status: 'dispatching' }) as never)).toBeNull();
	});

	it('a row of a note being dispatched reads Dispatching', () => {
		expect(noteRow(note({ status: 'dispatching', docket_number: 'DKT-1' }) as never)).toMatchObject(
			{
				statusLabel: 'Dispatching',
				statusVariant: 'info'
			}
		);
	});

	it('offers Try again only on a stalled dispatch that holds its docket', () => {
		const stalled = { status: 'dispatching', stalled: true, docket_number: 'DKT-1' };
		expect(canRetryDispatch(note(stalled) as never)).toBe(true);
		expect(canRetryDispatch(note({ ...stalled, stalled: false }) as never)).toBe(false);
		expect(canRetryDispatch(note({ ...stalled, status: 'dispatch_failed' }) as never)).toBe(false);
		expect(canRetryDispatch(note({ ...stalled, docket_number: undefined }) as never)).toBe(false);
	});
});

describe('e-way bill', () => {
	const over = { eway_needed: true, eway_enforcement: 'block' as const };

	it('a blocking company stops a dispatch over the limit; a warning one only says so', () => {
		expect(dispatchBlockedByEway(note(over))).toBe(true);
		expect(ewayTray(note(over))?.tone).toBe('danger');
		const warn = note({ eway_needed: true, eway_enforcement: 'warn' });
		expect(dispatchBlockedByEway(warn)).toBe(false);
		expect(ewayTray(warn)?.tone).toBe('warning');
		expect(ewayTray(note())).toBeNull();
		expect(ewayTray(note({ ...over, status: 'delivered' }))).toBeNull();
	});

	it('a note that left without its bill is flagged in the list', () => {
		expect(noteRow(note({ ...over, status: 'dispatched' })).flag).toBe('Left without e-way bill');
		expect(noteRow(note(over)).flag).toBeUndefined();
	});

	it('the list filter is sent only as Go knows it', () => {
		expect(dispatchListParams('all', { eway: 'missing' }).eway).toBe('missing');
		expect(dispatchListParams('all', { eway: 'x' }).eway).toBeUndefined();
	});

	it('the form takes the codes as typed and refuses a validity before the bill date', () => {
		const bill = {
			number: '1234 5678 9012',
			date: '2026-12-20',
			valid_until: '2026-12-21',
			vehicle_number: 'mh 12 ab 1234',
			transporter_id: '',
			transporter_name: ''
		};
		expect(recordEwayBillSchema.safeParse(bill).success).toBe(true);
		expect(recordEwayBillSchema.safeParse({ ...bill, number: '123' }).success).toBe(false);
		expect(recordEwayBillSchema.safeParse({ ...bill, valid_until: '2026-12-19' }).success).toBe(
			false
		);
	});
});
