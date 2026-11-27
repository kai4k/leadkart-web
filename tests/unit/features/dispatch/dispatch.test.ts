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
	markInTransit
} from '#lib/features/dispatch/api.ts';
import { markDispatchedSchema, markFailedSchema } from '#lib/features/dispatch/schemas.ts';
import {
	consignmentStatus,
	DISPATCH_EMPTY,
	DISPATCH_VIEWS,
	dispatchViewStatus,
	formatWeight,
	nextTransitions,
	noteActions,
	noteRow,
	noteTitle,
	stampLines,
	transitionLabel
} from '#lib/features/dispatch/view-models.ts';

afterEach(() => vi.unstubAllGlobals());

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const note = (over: Record<string, unknown> = {}) => ({
	id: U(1),
	tenant_id: U(900),
	order_id: U(20),
	order_number_display: 'SO-0412',
	customer_name: 'Gupta Pharma',
	status: 'pending',
	carrier_name: 'VRL Logistics',
	box_count: 3,
	weight_grams: 12500,
	created_at: '2026-11-20T09:00:00Z',
	created_by_membership_id: U(5),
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

	it.each([
		['dispatch', () => markDispatched(U(1), 'DKT-9001'), { docket_number: 'DKT-9001' }],
		['in-transit', () => markInTransit(U(1)), {}],
		['delivered', () => markDelivered(U(1)), {}],
		['failed', () => markFailed(U(1), 'Consignee shop closed'), { reason: 'Consignee shop closed' }]
	])('%s POSTs its body and answers the note (ADR 0074: 200)', async (step, run, body) => {
		const f = vi.fn().mockResolvedValue(json(note({ status: 'dispatched' })));
		vi.stubGlobal('fetch', f);
		const out = await run();
		expect(call(f).url.pathname).toBe(`/api/v1/dispatch/consignment-notes/${U(1)}/${step}`);
		expect(call(f).init?.method).toBe('POST');
		expect(JSON.parse(String(call(f).init?.body))).toEqual(body);
		expect(out?.status).toBe('dispatched');
	});

	it('a 204 (the caller cannot read the note) is null, not a crash', async () => {
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
		expect(await markInTransit(U(1))).toBeNull();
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
		expect(nextTransitions('pending')).toEqual(['dispatch', 'failed']);
		expect(nextTransitions('dispatched')).toEqual(['in_transit', 'delivered', 'failed']);
		expect(nextTransitions('in_transit')).toEqual(['delivered', 'failed']);
		expect(nextTransitions('delivered')).toEqual([]);
		expect(nextTransitions('failed')).toEqual([]);
	});

	it('labels, badges and weights read like people say them', () => {
		expect(transitionLabel('in_transit')).toBe('Mark in transit');
		expect(consignmentStatus('failed')).toEqual({ label: 'Failed', variant: 'danger' });
		expect(consignmentStatus('delivered').variant).toBe('success');
		expect(formatWeight(750)).toBe('750 g');
		expect(formatWeight(12500)).toBe('12.5 kg');
		expect(formatWeight(2000)).toBe('2 kg');
	});

	it('the section nav: All, then each status in the order a note walks them, each sent as Go names it', () => {
		expect(DISPATCH_VIEWS.map((v) => v.id)).toEqual([
			'all',
			'pending',
			'dispatched',
			'in-transit',
			'delivered',
			'failed'
		]);
		expect(dispatchViewStatus('all')).toBeUndefined();
		expect(dispatchViewStatus('in-transit')).toBe('in_transit');
		for (const v of DISPATCH_VIEWS) expect(DISPATCH_EMPTY[v.id].title).toBeTruthy();
	});

	it('the footer: ONE main step, failing at its start, the others beside the main one', () => {
		expect(noteActions('pending')).toEqual({ main: 'dispatch', others: [], fail: true });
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
		expect(lines.map((l) => l.key)).toEqual(['created', 'dispatched', 'in_transit', 'delivered']);
		expect(stampLines(note() as never).map((l) => l.key)).toEqual(['created']);
	});
});
