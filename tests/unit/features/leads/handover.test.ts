/**
 * ADR 0076 L3-L7: a leaver's leads wait in a handover queue until the team lead reassigns them.
 * Held to the generated Go contract (leadkart-go int/g4-staging): the lead rows, the bulk call and the summary.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { bulkAssign, handoverSummary, listLeadsOf } from '#lib/features/leads/handover/api.ts';
import { bulkAssignAll, bulkAssignBook } from '#lib/features/leads/handover/service.ts';
import {
	bulkAssignSummary,
	handoverCounts,
	handoverLeadRow,
	handoverWaiting
} from '#lib/features/leads/handover/view-models.ts';

import { exact, fake, fakeLead } from '../../../support/fake/vitest.ts';
import {
	BulkAssignLeadsResponse,
	HandoverSummaryResponse
} from '../../../../src/lib/api/generated/openapi-zod.ts';

afterEach(() => vi.unstubAllGlobals());

const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const lead = (n: number) => fakeLead({ id: U(n), contact_name: `Lead ${n}` });

describe('reads', () => {
	it("a member's leads: GET /crm/leads?owner= with the cursor, as a Page", async () => {
		const fetchMock = vi
			.fn()
			.mockResolvedValue(
				json({ items: [lead(10)], sort: 'created:desc', has_more: true, next_cursor: 'c2' })
			);
		vi.stubGlobal('fetch', fetchMock);
		const page = await listLeadsOf(U(1), { cursor: 'c1', page_size: 50 });
		const url = new URL(String(fetchMock.mock.calls[0]![0]), 'http://x');
		expect(url.pathname).toBe('/api/v1/crm/leads');
		expect(Object.fromEntries(url.searchParams)).toEqual({
			owner: U(1),
			cursor: 'c1',
			page_size: '50'
		});
		expect(page.items).toHaveLength(1);
		expect(page.next_cursor).toBe('c2');
	});

	it("the summary: Go's leads_by_stage and pending_reminders, read strictly", async () => {
		const fetchMock = vi.fn().mockResolvedValue(
			json(
				fake(HandoverSummaryResponse, {
					assignee_membership_id: U(1),
					leads_by_stage: exact({ new: 3, contacted: 2 }),
					pending_reminders: 4
				})
			)
		);
		vi.stubGlobal('fetch', fetchMock);
		const s = await handoverSummary(U(1));
		expect(String(fetchMock.mock.calls[0]![0])).toBe(
			`/api/v1/crm/leads/handover-summary?assignee=${U(1)}`
		);
		expect(handoverCounts(s)).toEqual({
			total: 5,
			stages: [
				{ stage: 'new', label: 'New', count: 3 },
				{ stage: 'contacted', label: 'Contacted', count: 2 }
			],
			pendingReminders: 4
		});
		expect(handoverWaiting(s)).toEqual({
			headline: '5 leads and 4 pending reminders',
			badges: [
				{ key: 'new', label: 'New 3' },
				{ key: 'contacted', label: 'Contacted 2' }
			]
		});
		// a member who holds nothing: no stage appears (Go leaves an empty stage out)
		vi.stubGlobal(
			'fetch',
			vi.fn().mockResolvedValue(
				json(
					fake(HandoverSummaryResponse, {
						assignee_membership_id: U(1),
						leads_by_stage: exact({}),
						pending_reminders: 0
					})
				)
			)
		);
		const empty = await handoverSummary(U(1));
		expect(handoverCounts(empty).total).toBe(0);
		expect(handoverWaiting(empty)).toBeNull();
		// a body that is not Go's shape is a schema error, not a silently empty summary
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ by_stage: { new: 1 } })));
		await expect(handoverSummary(U(1))).rejects.toThrow();
	});
});

describe('bulkAssign', () => {
	it('posts the chosen leads, the new owner and the reason', async () => {
		const fetchMock = vi.fn().mockResolvedValue(
			json(
				fake(BulkAssignLeadsResponse, {
					assigned: 2,
					skipped: [{ lead_id: U(12), code: 'lead_not_found' }],
					remaining: 0
				})
			)
		);
		vi.stubGlobal('fetch', fetchMock);
		const out = await bulkAssign({
			to_assignee_membership_id: U(2),
			reason: 'Left',
			lead_ids: [U(11), U(12), U(13)]
		});
		expect(fetchMock.mock.calls[0]![0]).toBe('/api/v1/crm/leads/bulk-assign');
		const init = fetchMock.mock.calls[0]![1] as RequestInit;
		expect(JSON.parse(String(init.body))).toEqual({
			to_assignee_membership_id: U(2),
			reason: 'Left',
			lead_ids: [U(11), U(12), U(13)]
		});
		expect(out.assigned).toBe(2);
		expect(out.skipped).toEqual([{ lead_id: U(12), code: 'lead_not_found' }]);
	});
});

describe('bulkAssignAll: everything of one member, in the batches Go allows', () => {
	it('repeats while Go says some remain, and adds the batches up', async () => {
		const fetchMock = vi
			.fn()
			.mockResolvedValueOnce(
				json(fake(BulkAssignLeadsResponse, { assigned: 500, skipped: [], remaining: 120 }))
			)
			.mockResolvedValueOnce(
				json(
					fake(BulkAssignLeadsResponse, {
						assigned: 118,
						skipped: [{ lead_id: U(5), code: 'lead_not_found' }],
						remaining: 0
					})
				)
			);
		vi.stubGlobal('fetch', fetchMock);
		const out = await bulkAssignAll({
			from_assignee_membership_id: U(1),
			to_assignee_membership_id: U(2),
			reason: 'Left'
		});
		expect(fetchMock).toHaveBeenCalledTimes(2);
		expect(JSON.parse(String((fetchMock.mock.calls[1]![1] as RequestInit).body))).toEqual({
			from_assignee_membership_id: U(1),
			to_assignee_membership_id: U(2),
			reason: 'Left'
		});
		expect(out).toMatchObject({ assigned: 618, remaining: 0 });
		expect(out.skipped).toHaveLength(1);
	});

	it('stops when a batch moves nothing, so a stuck queue cannot loop for ever', async () => {
		const fetchMock = vi
			.fn()
			.mockResolvedValue(
				json(fake(BulkAssignLeadsResponse, { assigned: 0, skipped: [], remaining: 7 }))
			);
		vi.stubGlobal('fetch', fetchMock);
		const out = await bulkAssignAll({
			from_assignee_membership_id: U(1),
			to_assignee_membership_id: U(2),
			reason: 'Left'
		});
		expect(fetchMock).toHaveBeenCalledTimes(1);
		expect(out.remaining).toBe(7);
	});

	it('a 422 assignee_not_eligible is thrown as the typed error, nothing claimed', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn().mockResolvedValue(json({ error: 'assignee_not_eligible', message: 'raw' }, 422))
		);
		await expect(
			bulkAssignAll({
				from_assignee_membership_id: U(1),
				to_assignee_membership_id: U(2),
				reason: 'Left'
			})
		).rejects.toMatchObject({ code: 'assignee_not_eligible', status: 422 });
	});
});

describe('bulkAssignBook: the whole book one handover moved (ADR 0077)', () => {
	it('names the batch (from_batch_id), repeats while Go says some remain, and adds the calls up', async () => {
		const fetchMock = vi
			.fn()
			.mockResolvedValueOnce(
				json(fake(BulkAssignLeadsResponse, { assigned: 500, skipped: [], remaining: 40 }))
			)
			.mockResolvedValueOnce(
				json(fake(BulkAssignLeadsResponse, { assigned: 40, skipped: [], remaining: 0 }))
			);
		vi.stubGlobal('fetch', fetchMock);
		const out = await bulkAssignBook({
			from_batch_id: U(9),
			to_assignee_membership_id: U(2),
			reason: 'Replacement hire'
		});
		expect(fetchMock).toHaveBeenCalledTimes(2);
		expect(JSON.parse(String((fetchMock.mock.calls[0]![1] as RequestInit).body))).toEqual({
			from_batch_id: U(9),
			to_assignee_membership_id: U(2),
			reason: 'Replacement hire'
		});
		expect(out).toMatchObject({ assigned: 540, remaining: 0 });
	});
});

describe('view model', () => {
	it('names a lead that moved since it was picked (skip code lead_moved)', () => {
		const s = bulkAssignSummary(
			fake(BulkAssignLeadsResponse, {
				assigned: 0,
				skipped: [{ lead_id: U(11), code: 'lead_moved' }],
				remaining: 0
			}),
			[lead(11)] as never[]
		);
		expect(s.skipped).toEqual([
			{ name: 'Lead 11', why: 'Moved to someone else since you picked it.' }
		]);
	});

	it('summarises a batch: counts, who was skipped and why, what still waits', () => {
		const leads = [lead(11), lead(12)] as never[];
		const s = bulkAssignSummary(
			fake(BulkAssignLeadsResponse, {
				assigned: 1,
				skipped: [{ lead_id: U(12), code: 'lead_not_found' }],
				remaining: 3
			}),
			leads
		);
		expect(s.variant).toBe('warning');
		expect(s.message).toBe('1 lead reassigned, 1 skipped, 3 still waiting');
		expect(s.skipped).toEqual([{ name: 'Lead 12', why: 'No longer in your scope.' }]);
		const clean = bulkAssignSummary(
			fake(BulkAssignLeadsResponse, { assigned: 2, skipped: [], remaining: 0 }),
			leads
		);
		expect(clean).toMatchObject({ variant: 'success', message: '2 leads reassigned' });
	});
});

describe('a leaver lead row (RW2-M3)', () => {
	it('names the stage in words, in the stage colour, and the place as the lead list does', () => {
		const row = handoverLeadRow({
			...lead(1),
			stage: 'negotiation',
			city: 'Indore',
			state: 'Madhya Pradesh',
			pincode: '452001'
		} as never);
		expect(row).toMatchObject({
			stageLabel: 'Negotiation',
			stageVariant: 'warning',
			place: 'Indore, Madhya Pradesh · 452001'
		});
	});
});
