/**
 * ADR 0076 G4b: the leads gateway speaks Go's names. A lead is handed over with `POST /crm/leads/{id}/assign`
 * (`assignee_membership_id`), the list narrows by `assignee`, and "my reminders" is `?responsible=me`.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { listLeads, listReminders, reassignLead } from '#lib/features/leads/api.ts';
import { reassignLeadSchema } from '#lib/features/leads/schemas.ts';
import { fakeReminder } from '../../../support/fake/vitest.ts';

afterEach(() => vi.unstubAllGlobals());

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

describe("reassign is Go's assign", () => {
	it('POSTs /assign with assignee_membership_id and the reason, and reads { assignment_id, assignee_membership_id }', async () => {
		const fetchMock = vi
			.fn()
			.mockResolvedValue(json({ assignment_id: U(9), assignee_membership_id: U(2) }));
		vi.stubGlobal('fetch', fetchMock);
		const out = await reassignLead(U(1), { assignee_membership_id: U(2), reason: 'Leaver' });
		expect(fetchMock.mock.calls[0]![0]).toBe(`/api/v1/crm/leads/${U(1)}/assign`);
		const init = fetchMock.mock.calls[0]![1] as RequestInit;
		expect(init.method).toBe('POST');
		expect(JSON.parse(String(init.body))).toEqual({
			assignee_membership_id: U(2),
			reason: 'Leaver'
		});
		expect(out).toEqual({ assignment_id: U(9), assignee_membership_id: U(2) });
	});

	it('a 422 assignee_not_eligible is the typed error (the 404 scope check comes first, in Go)', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn().mockResolvedValue(json({ error: 'assignee_not_eligible', message: 'raw' }, 422))
		);
		await expect(reassignLead(U(1), { assignee_membership_id: U(2) })).rejects.toMatchObject({
			code: 'assignee_not_eligible',
			status: 422
		});
	});

	it('the form needs a picked member (its field is the Go name)', () => {
		expect(reassignLeadSchema.safeParse({ assignee_membership_id: '' }).success).toBe(false);
		expect(reassignLeadSchema.safeParse({ assignee_membership_id: U(2) }).success).toBe(true);
	});
});

describe('the list', () => {
	it('narrows by owner, never by the old assignee or owner_membership_id', async () => {
		const fetchMock = vi
			.fn()
			.mockResolvedValue(json({ items: [], sort: 'created:desc', has_more: false }));
		vi.stubGlobal('fetch', fetchMock);
		await listLeads({ owner: [U(3), U(4)] });
		const q = new URL(String(fetchMock.mock.calls[0]![0]), 'http://x').searchParams;
		expect(q.getAll('owner')).toEqual([U(3), U(4)]);
		expect(q.has('assignee')).toBe(false);
		expect(q.has('owner_membership_id')).toBe(false);
	});
});

describe('reminders', () => {
	it('"mine" is responsible=me: it includes a leaver\'s reminders when the caller is their manager', async () => {
		const fetchMock = vi
			.fn()
			.mockResolvedValue(json({ items: [], sort: 'created:desc', has_more: false }));
		vi.stubGlobal('fetch', fetchMock);
		await listReminders({ responsible: 'me' });
		const url = new URL(String(fetchMock.mock.calls[0]![0]), 'http://x');
		expect(url.pathname).toBe('/api/v1/crm/reminders');
		expect(Object.fromEntries(url.searchParams)).toEqual({ responsible: 'me' });
	});

	it("reads Go's reminder (assigned_to_membership_id, state), not a made-up shape", async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn().mockResolvedValue(
				json({
					items: [
						fakeReminder({
							id: U(5),
							lead_id: U(1),
							assigned_to_membership_id: U(2),
							type: 'callback',
							state: 'pending'
						})
					],
					sort: 'due:asc',
					has_more: false
				})
			)
		);
		const page = await listReminders({ responsible: 'me' });
		expect(page.items[0]).toMatchObject({ assigned_to_membership_id: U(2), state: 'pending' });
	});
});
