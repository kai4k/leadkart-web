/**
 * The leads gateway speaks Go: its routes, its names, its three answers (ADR 0074: the lead, 204, or an id).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	changeStage,
	changeTemperature,
	convertLead,
	createReminder,
	listLeadClosedReminders,
	listLeadTasks,
	listLeads,
	loseLead
} from '#lib/features/leads/api.ts';

afterEach(() => vi.unstubAllGlobals());

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const noBody = () => new Response(null, { status: 204 });

const GO_LEAD = {
	id: U(1),
	tenant_id: U(2),
	stage: 'interested',
	temperature: 'hot',
	contact_name: 'Mahesh Agarwal',
	phone_e164: '+919876543210',
	has_drug_licence: true,
	has_gst: true,
	gst_verified: false,
	created_at: '2026-11-20T10:00:00Z'
};

function stub(res: Response) {
	const fetchMock = vi.fn().mockResolvedValue(res);
	vi.stubGlobal('fetch', fetchMock);
	return fetchMock;
}
const call = (m: ReturnType<typeof vi.fn>) => {
	const [url, init] = m.mock.calls[0] as [string, RequestInit];
	return {
		url: new URL(url, 'http://x'),
		init,
		body: init.body ? JSON.parse(String(init.body)) : undefined
	};
};

describe('the lead writes', () => {
	it('moves the stage with POST /stage { new_stage } and reads the lead back', async () => {
		const m = stub(json(GO_LEAD));
		const out = await changeStage(U(1), { new_stage: 'interested' });
		const c = call(m);
		expect(c.url.pathname).toBe(`/api/v1/crm/leads/${U(1)}/stage`);
		expect(c.init.method).toBe('POST');
		expect(c.body).toEqual({ new_stage: 'interested' });
		expect(out?.stage).toBe('interested');
	});

	it('changes the temperature with { new_temperature }', async () => {
		const m = stub(json(GO_LEAD));
		await changeTemperature(U(1), 'hot');
		expect(call(m).body).toEqual({ new_temperature: 'hot' });
	});

	it('answers null on a 204: the write committed and the caller may not read the lead', async () => {
		stub(noBody());
		expect(await convertLead(U(1))).toBeNull();
	});

	it('loses a lead with its reason', async () => {
		const m = stub(json({ ...GO_LEAD, stage: 'lost' }));
		await loseLead(U(1), { reason: 'Chose another company' });
		const c = call(m);
		expect(c.url.pathname).toBe(`/api/v1/crm/leads/${U(1)}/lose`);
		expect(c.body).toEqual({ reason: 'Chose another company' });
	});

	it('refuses a lead that is not Go`s (a drifted contract is a SchemaError, never a half-drawn screen)', async () => {
		stub(json({ id: U(1), stage: 'mystery' }));
		await expect(convertLead(U(1))).rejects.toMatchObject({ name: 'SchemaError' });
	});

	it('creates a reminder for one member and reads the new id', async () => {
		const m = stub(json({ reminder_id: U(9) }, 201));
		const out = await createReminder(U(1), {
			assigned_to_membership_id: U(7),
			due_at: '2026-11-28T09:30:00+05:30',
			notes: 'Send the price list'
		});
		expect(call(m).url.pathname).toBe(`/api/v1/crm/leads/${U(1)}/reminders`);
		expect(out).toEqual({ reminder_id: U(9) });
	});
});

describe('the list', () => {
	it('sends Go`s names: pincode, name, page_size; never an empty filter', async () => {
		const m = stub(json({ items: [], has_more: false }));
		await listLeads({ name: 'mahesh', pincode: '452001', stage: 'new', page_size: 50 });
		expect(Object.fromEntries(call(m).url.searchParams)).toEqual({
			name: 'mahesh',
			pincode: '452001',
			stage: 'new',
			page_size: '50'
		});
	});

	it('asks for the handover queue and the pool with their own parameters', async () => {
		const m = stub(json({ items: [], has_more: false }));
		await listLeads({ assignee_status: 'inactive' });
		expect(call(m).url.searchParams.get('assignee_status')).toBe('inactive');
	});

	it('answers the page envelope with the cursor Go gave', async () => {
		stub(json({ items: [GO_LEAD], has_more: true, next_cursor: 'abc_DEF' }));
		const page = await listLeads();
		expect(page).toMatchObject({ has_more: true, next_cursor: 'abc_DEF' });
		expect(page.items[0]?.phone_e164).toBe('+919876543210');
	});
});

describe('reads Go is still adding (lane B contract requests)', () => {
	it('reads the closed reminders of a lead with lead_id and state=closed (LB-5)', async () => {
		const m = stub(json({ items: [], has_more: false }));
		await listLeadClosedReminders(U(1));
		expect(Object.fromEntries(call(m).url.searchParams)).toEqual({
			lead_id: U(1),
			state: 'closed'
		});
	});

	it('reads the open tasks of a lead with lead_id and open=true (LB-6)', async () => {
		const m = stub(json({ items: [], has_more: false }));
		await listLeadTasks(U(1));
		const c = call(m);
		expect(c.url.pathname).toBe('/api/v1/tasks/work-items');
		expect(Object.fromEntries(c.url.searchParams)).toEqual({ lead_id: U(1), open: 'true' });
	});
});
