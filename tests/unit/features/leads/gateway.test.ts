/**
 * The leads gateway speaks Go: its routes, its names, its three answers (ADR 0074: the lead, 204, or an id).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	changeStage,
	changeTemperature,
	convertLead,
	createLead,
	createReminder,
	listLeadClosedReminders,
	listLeadTasks,
	listLeads,
	loseLead,
	updateLead
} from '#lib/features/leads/api.ts';
import { createLeadSchema } from '#lib/features/leads/schemas.ts';
import { fakeLead } from '../../../support/fake/vitest.ts';

afterEach(() => vi.unstubAllGlobals());

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const noBody = () => new Response(null, { status: 204 });

const GO_LEAD = fakeLead({
	id: U(1),
	stage: 'interested',
	temperature: 'hot',
	contact_name: 'Mahesh Agarwal',
	phone_e164: '+919876543210'
});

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
		await loseLead(U(1), { reason_code: 'competitor', reason: 'Chose another company' });
		const c = call(m);
		expect(c.url.pathname).toBe(`/api/v1/crm/leads/${U(1)}/lose`);
		expect(c.body).toEqual({ reason_code: 'competitor', reason: 'Chose another company' });
	});

	it('edits the state by its code; an emptied state is sent as "" so Go clears it (GOR-I1)', async () => {
		const m = stub(json({ ...GO_LEAD, state_code: '27', state: 'Maharashtra' }));
		const out = await updateLead(U(1), { state_code: '27' });
		expect(call(m).init.method).toBe('PATCH');
		expect(call(m).body).toEqual({ state_code: '27' });
		expect(out?.state).toBe('Maharashtra');
		const cleared = stub(json({ ...GO_LEAD, state_code: undefined, state: undefined }));
		await updateLead(U(1), { state_code: '' });
		expect(call(cleared).body).toEqual({ state_code: '' });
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
		const m = stub(json({ items: [], sort: 'created:desc', has_more: false }));
		await listLeads({ name: 'mahesh', pincode: ['452001'], stage: ['new'], page_size: 50 });
		expect(Object.fromEntries(call(m).url.searchParams)).toEqual({
			name: 'mahesh',
			pincode: '452001',
			stage: 'new',
			page_size: '50'
		});
	});

	it("asks for the customers missing a field with Go's `missing`", async () => {
		const m = stub(json({ items: [], sort: 'created:desc', has_more: false }));
		await listLeads({ missing: 'state_code' });
		expect(call(m).url.searchParams.get('missing')).toBe('state_code');
	});

	it('asks for the handover queue and the pool with their own parameters', async () => {
		const m = stub(json({ items: [], sort: 'created:desc', has_more: false }));
		await listLeads({ assignee_status: 'left' });
		expect(call(m).url.searchParams.get('assignee_status')).toBe('left');
	});

	it('repeats a multi-value filter and sends owners, team, flags and the sort under their own names', async () => {
		const m = stub(json({ items: [], sort: 'name:asc', has_more: false }));
		await listLeads({
			stage: ['new', 'contacted'],
			owner: [U(2), 'none'],
			team: U(3),
			has_phone: true,
			follow_up: 'today',
			sort: 'name:asc'
		});
		const q = call(m).url.searchParams;
		expect(q.getAll('stage')).toEqual(['new', 'contacted']);
		expect(q.getAll('owner')).toEqual([U(2), 'none']);
		expect(q.get('team')).toBe(U(3));
		expect(q.get('has_phone')).toBe('true');
		expect(q.get('follow_up')).toBe('today');
		expect(q.get('sort')).toBe('name:asc');
	});

	it('answers the page envelope with the cursor Go gave', async () => {
		stub(json({ items: [GO_LEAD], sort: 'created:desc', has_more: true, next_cursor: 'abc_DEF' }));
		const page = await listLeads();
		expect(page).toMatchObject({ has_more: true, next_cursor: 'abc_DEF' });
		expect(page.items[0]?.phone_e164).toBe('+919876543210');
	});
});

describe('creating a lead (LB-3)', () => {
	it('sends only what the person gave: Go refuses an empty business type or medicine system', async () => {
		const m = stub(json({ id: U(5) }, 201));
		const out = await createLead({
			contact_name: 'Mahesh Agarwal',
			phone_e164: '+919876543210',
			city: '',
			district: '',
			state_code: '23',
			pincode: '452001',
			business_type: '',
			medicine_system: 'Allopathic'
		});
		const c = call(m);
		expect(c.url.pathname).toBe('/api/v1/crm/leads');
		expect(c.init.method).toBe('POST');
		expect(c.body).toEqual({
			contact_name: 'Mahesh Agarwal',
			phone_e164: '+919876543210',
			state_code: '23',
			pincode: '452001',
			medicine_system: 'Allopathic'
		});
		expect(out).toEqual({ id: U(5) });
	});

	it('sends the state as its GST code, and a lead with no state picked without one (GOR-I1)', async () => {
		const m = stub(json({ id: U(5) }, 201));
		await createLead({
			contact_name: 'Mahesh Agarwal',
			phone_e164: '+919876543210',
			city: 'Indore',
			district: '',
			state_code: '',
			pincode: '452001',
			business_type: '',
			medicine_system: ''
		});
		expect(call(m).body).toEqual({
			contact_name: 'Mahesh Agarwal',
			phone_e164: '+919876543210',
			city: 'Indore',
			pincode: '452001'
		});
	});

	it('the form takes a state only from the one list: never typed text, never a retired code', () => {
		const base = {
			contact_name: 'A',
			phone_e164: '+919876543210',
			city: '',
			district: '',
			pincode: '452001',
			business_type: '',
			medicine_system: ''
		};
		expect(createLeadSchema.safeParse({ ...base, state_code: '27' }).success).toBe(true);
		expect(createLeadSchema.safeParse({ ...base, state_code: '' }).success).toBe(true);
		expect(createLeadSchema.safeParse({ ...base, state_code: 'Maharashtra' }).success).toBe(false);
		expect(createLeadSchema.safeParse({ ...base, state_code: '28' }).success).toBe(false);
	});

	it('sends only the fields of CreateLeadRequest: Go refuses any other field with 400 invalid_body (4t RG2-M3)', async () => {
		const m = stub(json({ id: U(5) }, 201));
		await createLead({
			contact_name: 'Mahesh Agarwal',
			phone_e164: '+919876543210',
			pincode: '452001',
			// @ts-expect-error an extra field the gateway must strip
			stage: 'converted',
			assignee: 'x'
		});
		expect(call(m).body).toEqual({
			contact_name: 'Mahesh Agarwal',
			phone_e164: '+919876543210',
			pincode: '452001'
		});
	});
});

describe('the lead history reads Go serves (LB-5, LB-6)', () => {
	it('reads the closed reminders of a lead from its own route, keyset-paged (LB-5)', async () => {
		const m = stub(json({ items: [], sort: 'created:desc', has_more: false }));
		await listLeadClosedReminders(U(1), { page_size: 20 });
		const c = call(m);
		expect(c.url.pathname).toBe(`/api/v1/crm/leads/${U(1)}/closed-reminders`);
		expect(Object.fromEntries(c.url.searchParams)).toEqual({ page_size: '20' });
	});

	it('reads the open tasks of a lead with lead_id and open=true (LB-6)', async () => {
		const m = stub(json({ items: [], sort: 'created:desc', has_more: false }));
		await listLeadTasks(U(1));
		const c = call(m);
		expect(c.url.pathname).toBe('/api/v1/tasks/work-items');
		expect(Object.fromEntries(c.url.searchParams)).toEqual({ lead_id: U(1), open: 'true' });
	});
});
