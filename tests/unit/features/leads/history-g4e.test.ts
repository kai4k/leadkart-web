/**
 * ADR 0076 G4e: a lead's histories are Go's keyset reads (assignments, calls, reminder assignments), and its
 * reminders are Go's `GET /crm/reminders?lead_id=` with `sent` / `cancel` as the only actions. No legacy per-lead path.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	cancelReminder,
	listLeadAssignments,
	listLeadCalls,
	listLeadRecordHistory,
	listLeadReminderAssignments,
	listLeadReminders,
	logCall,
	markReminderSent
} from '#lib/features/leads/api.ts';
import { fake } from '../../../support/fake/vitest.ts';
import { LeadAssignmentDto, LeadCallDto } from '../../../../src/lib/api/generated/openapi-zod.ts';

afterEach(() => vi.unstubAllGlobals());

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const stub = (res: Response) => {
	const fetchMock = vi.fn().mockResolvedValue(res);
	vi.stubGlobal('fetch', fetchMock);
	return fetchMock;
};
const url = (fetchMock: ReturnType<typeof vi.fn>) =>
	new URL(String(fetchMock.mock.calls[0]![0]), 'http://x');

const assignment = fake(LeadAssignmentDto, {
	id: U(10),
	lead_id: U(1),
	previous_assignee_membership_id: U(2),
	assignee_membership_id: U(3),
	assigned_by_membership_id: U(4),
	reason: 'Leaver'
});

describe('the lead histories', () => {
	it('assignments: GET /crm/leads/{id}/assignments, one keyset page', async () => {
		const f = stub(
			json({ items: [assignment], sort: 'created:desc', has_more: true, next_cursor: 'c2' })
		);
		const page = await listLeadAssignments(U(1), { cursor: 'c1', page_size: 25 });
		expect(url(f).pathname).toBe(`/api/v1/crm/leads/${U(1)}/assignments`);
		expect(Object.fromEntries(url(f).searchParams)).toEqual({ cursor: 'c1', page_size: '25' });
		expect(page).toMatchObject({ has_more: true, next_cursor: 'c2' });
		expect(page.items[0]!.assignee_membership_id).toBe(U(3));
	});

	it('changes: GET /crm/leads/{id}/history reads audit events as timeline entries', async () => {
		const f = stub(
			json({
				events: [
					{
						id: U(30),
						action: 'api.write',
						actor_membership_id: U(2),
						actor_name: 'Bina Boss',
						changed_by_support: false,
						correlation_id: 'trace-1',
						occurred_at: '2026-11-21T10:00:00Z',
						duration_ms: 3,
						succeeded: true,
						payload: { method: 'POST', route: 'POST /api/v1/crm/leads/{leadId}/reopen' }
					}
				],
				has_more: true,
				next_cursor: 'c2'
			})
		);
		const page = await listLeadRecordHistory(U(1), { cursor: 'c1' });
		expect(url(f).pathname).toBe(`/api/v1/crm/leads/${U(1)}/history`);
		expect(url(f).searchParams.get('cursor')).toBe('c1');
		expect(page).toMatchObject({ has_more: true, next_cursor: 'c2' });
		expect(page.items[0]).toMatchObject({
			event_type: 'api.write',
			actor_name: 'Bina Boss',
			trace_id: 'trace-1'
		});
	});

	it('calls: GET /crm/leads/{id}/calls reads Go call rows', async () => {
		const f = stub(
			json({
				items: [
					fake(LeadCallDto, {
						id: U(20),
						lead_id: U(1),
						outcome: 'callback_requested',
						logged_by_membership_id: U(2),
						callback_window_start_at: '2026-11-21T10:00:00Z'
					})
				],
				has_more: false
			})
		);
		const page = await listLeadCalls(U(1));
		expect(url(f).pathname).toBe(`/api/v1/crm/leads/${U(1)}/calls`);
		expect(page.items[0]!.outcome).toBe('callback_requested');
	});

	it('reminder assignments: GET /crm/leads/{id}/reminder-assignments', async () => {
		const f = stub(
			json({
				items: [{ ...assignment, reminder_id: U(30), previous_assignee_membership_id: U(2) }],
				has_more: false
			})
		);
		const page = await listLeadReminderAssignments(U(1));
		expect(url(f).pathname).toBe(`/api/v1/crm/leads/${U(1)}/reminder-assignments`);
		expect(page.items).toHaveLength(1);
	});

	it('a page size Go refuses is the typed 400 invalid_page_size', async () => {
		stub(json({ error: 'invalid_page_size', message: 'raw' }, 400));
		await expect(listLeadAssignments(U(1), { page_size: 5 })).rejects.toMatchObject({
			code: 'invalid_page_size',
			status: 400
		});
	});

	it('a body that is not Go shape is a schema error, never a silent empty list', async () => {
		stub(json({ items: [{ id: 'x' }], sort: 'created:desc', has_more: false }));
		await expect(listLeadCalls(U(1))).rejects.toThrow();
	});
});

describe('the lead reminders', () => {
	it("lists Go's pending reminders of the lead: GET /crm/reminders?lead_id=", async () => {
		const f = stub(json({ items: [], sort: 'created:desc', has_more: false }));
		await listLeadReminders(U(1));
		expect(url(f).pathname).toBe('/api/v1/crm/reminders');
		expect(url(f).searchParams.get('lead_id')).toBe(U(1));
	});

	it('mark sent: POST /crm/reminders/{id}/sent', async () => {
		const f = stub(new Response(null, { status: 204 }));
		await markReminderSent(U(30));
		expect(String(f.mock.calls[0]![0])).toBe(`/api/v1/crm/reminders/${U(30)}/sent`);
		expect((f.mock.calls[0]![1] as RequestInit).method).toBe('POST');
	});

	it('cancel: POST /crm/reminders/{id}/cancel with the reason', async () => {
		const f = stub(new Response(null, { status: 204 }));
		await cancelReminder(U(30), 'Duplicate');
		expect(String(f.mock.calls[0]![0])).toBe(`/api/v1/crm/reminders/${U(30)}/cancel`);
		expect(JSON.parse(String((f.mock.calls[0]![1] as RequestInit).body))).toEqual({
			reason: 'Duplicate'
		});
	});

	it('cancel answers 404 reminder_not_found before it asks for a reason (Go checks scope first)', async () => {
		stub(json({ error: 'reminder_not_found', message: 'raw' }, 404));
		await expect(cancelReminder(U(30), 'x')).rejects.toMatchObject({
			code: 'reminder_not_found',
			status: 404
		});
	});
});

describe('logging a call', () => {
	it('POSTs outcome and notes and reads { call_id }', async () => {
		const f = stub(json({ call_id: U(40) }, 201));
		const out = await logCall(U(1), { outcome: 'callback_requested', notes: 'Call Monday' });
		expect(String(f.mock.calls[0]![0])).toBe(`/api/v1/crm/leads/${U(1)}/calls`);
		expect(JSON.parse(String((f.mock.calls[0]![1] as RequestInit).body))).toEqual({
			outcome: 'callback_requested',
			notes: 'Call Monday'
		});
		expect(out).toEqual({ call_id: U(40) });
	});
});
