/**
 * ADR 0076 G4e: a leaver's open tasks are handed over like their leads. The gateway speaks Go's names:
 * `GET /tasks/work-items?assignee=`, `/handover-summary`, `POST /bulk-reassign` ({ batch_id, assigned, skipped,
 * remaining }) and the per-task assignment trail.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	bulkReassign,
	handoverSummary,
	listOpenTasksOf,
	listWorkItemAssignments
} from '#lib/features/tasks/api.ts';
import { openTaskCounts, tasksWaiting } from '#lib/features/tasks/view-models.ts';
import { reassignAllTasks } from '#lib/features/tasks/service.ts';

afterEach(() => vi.unstubAllGlobals());

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const task = (n: number, state = 'pending', over: Record<string, unknown> = {}) => ({
	id: U(n),
	tenant_id: U(900),
	type: 'follow_up',
	priority: 'medium',
	state,
	title: `Task ${n}`,
	assigned_to_membership_id: U(1),
	assigned_by_membership_id: U(2),
	due_at: '2026-12-01T10:00:00Z',
	created_at: '2026-11-01T10:00:00Z',
	created_by_membership_id: U(2),
	...over
});
const url = (f: ReturnType<typeof vi.fn>, i = 0) =>
	new URL(String(f.mock.calls[i]![0]), 'http://x');

describe('reads', () => {
	it("a member's tasks: GET /tasks/work-items?assignee= with the cursor, open ones only", async () => {
		const f = vi.fn().mockResolvedValue(
			json({
				items: [task(10), task(11, 'completed'), task(12, 'overdue', { lead_id: U(5) })],
				has_more: true,
				next_cursor: 'c2'
			})
		);
		vi.stubGlobal('fetch', f);
		const page = await listOpenTasksOf(U(1), { cursor: 'c1' });
		expect(url(f).pathname).toBe('/api/v1/tasks/work-items');
		expect(Object.fromEntries(url(f).searchParams)).toEqual({ assignee: U(1), cursor: 'c1' });
		// terminal tasks are not handed over (Go skips them as work_item_terminal): they stay off the list
		expect(page.items.map((t) => t.id)).toEqual([U(10), U(12)]);
		expect(page.items[1]!.lead_id).toBe(U(5));
		expect(page).toMatchObject({ has_more: true, next_cursor: 'c2' });
	});

	it("the summary is Go's open and open_by_state, read strictly", async () => {
		const f = vi.fn().mockResolvedValue(
			json({
				assignee_membership_id: U(1),
				open: 5,
				open_by_state: { pending: 3, in_progress: 1, overdue: 1 }
			})
		);
		vi.stubGlobal('fetch', f);
		const s = await handoverSummary(U(1));
		expect(url(f).pathname).toBe('/api/v1/tasks/work-items/handover-summary');
		expect(url(f).searchParams.get('assignee')).toBe(U(1));
		expect(openTaskCounts(s)).toEqual({
			total: 5,
			states: [
				{ state: 'pending', label: 'Pending 3' },
				{ state: 'in_progress', label: 'In progress 1' },
				{ state: 'overdue', label: 'Overdue 1' }
			]
		});
		expect(tasksWaiting(s)).toEqual({
			headline: '5 open tasks',
			badges: [
				{ key: 'pending', label: 'Pending 3' },
				{ key: 'in_progress', label: 'In progress 1' },
				{ key: 'overdue', label: 'Overdue 1' }
			]
		});
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ open: 'x' })));
		await expect(handoverSummary(U(1))).rejects.toThrow();
	});

	it("a task's assignment trail: GET /tasks/work-items/{id}/assignments, keyset", async () => {
		const f = vi.fn().mockResolvedValue(
			json({
				items: [
					{
						id: U(50),
						work_item_id: U(10),
						assignee_membership_id: U(3),
						assigned_by_membership_id: U(2),
						assigned_at: '2026-11-20T10:00:00Z'
					}
				],
				has_more: false
			})
		);
		vi.stubGlobal('fetch', f);
		const page = await listWorkItemAssignments(U(10), { page_size: 25 });
		expect(url(f).pathname).toBe(`/api/v1/tasks/work-items/${U(10)}/assignments`);
		expect(url(f).searchParams.get('page_size')).toBe('25');
		expect(page.items).toHaveLength(1);
	});

	it('a page size Go refuses is the typed 400 invalid_page_size', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn().mockResolvedValue(json({ error: 'invalid_page_size', message: 'raw' }, 400))
		);
		await expect(listWorkItemAssignments(U(10))).rejects.toMatchObject({
			code: 'invalid_page_size'
		});
	});
});

describe('bulk reassign', () => {
	it('posts the chosen tasks, the new owner and the reason', async () => {
		const f = vi.fn().mockResolvedValue(
			json({
				batch_id: U(801),
				assigned: 1,
				skipped: [{ work_item_id: U(12), code: 'work_item_terminal' }],
				remaining: 0
			})
		);
		vi.stubGlobal('fetch', f);
		const out = await bulkReassign({
			to_assignee_membership_id: U(3),
			reason: 'Left',
			work_item_ids: [U(10), U(12)]
		});
		expect(String(f.mock.calls[0]![0])).toBe('/api/v1/tasks/work-items/bulk-reassign');
		expect(JSON.parse(String((f.mock.calls[0]![1] as RequestInit).body))).toEqual({
			to_assignee_membership_id: U(3),
			reason: 'Left',
			work_item_ids: [U(10), U(12)]
		});
		expect(out.assigned).toBe(1);
		expect(out.skipped).toEqual([{ work_item_id: U(12), code: 'work_item_terminal' }]);
	});

	it.each(['reason_too_long', 'reason_invalid_characters', 'same_assignee', 'reason_required'])(
		'a 422 %s is the typed error, nothing claimed',
		async (code) => {
			vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ error: code, message: 'raw' }, 422)));
			await expect(
				bulkReassign({ to_assignee_membership_id: U(3), reason: 'x', work_item_ids: [U(10)] })
			).rejects.toMatchObject({ code, status: 422 });
		}
	);

	it('everything of one member repeats in the batches Go allows (the shared pattern)', async () => {
		const f = vi
			.fn()
			.mockResolvedValueOnce(json({ batch_id: U(801), assigned: 500, skipped: [], remaining: 20 }))
			.mockResolvedValueOnce(json({ batch_id: U(802), assigned: 20, skipped: [], remaining: 0 }));
		vi.stubGlobal('fetch', f);
		const out = await reassignAllTasks({
			from_assignee_membership_id: U(1),
			to_assignee_membership_id: U(3),
			reason: 'Left'
		});
		expect(f).toHaveBeenCalledTimes(2);
		expect(out).toMatchObject({ assigned: 520, remaining: 0 });
	});
});
