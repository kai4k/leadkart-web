/**
 * The tasks list screen (`tasks.work_items`, ADR 0089): every sort and filter is Go's, a person never reaches the URL,
 * an action is offered only when the permission and the state allow it, and every write carries its command id.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import {
	cancelWorkItem,
	completeWorkItem,
	createWorkItem,
	getWorkItem,
	listWorkItems,
	reassignWorkItem,
	startWorkItem
} from '#lib/features/tasks/api.ts';
import MemberFieldStub from '../../stubs/MemberFieldStub.svelte';
import { TASKS_LIST, taskListFields } from '#lib/features/tasks/list-config.ts';
import { createTaskSchema, reassignTaskSchema } from '#lib/features/tasks/schemas.ts';
import {
	createTaskRequest,
	openChoicePatch,
	openOnly,
	otherMembers,
	taskActions,
	TASK_REFUSED,
	taskCountBadges,
	taskCountsParams,
	taskListEmpty,
	taskListParams,
	taskRow
} from '#lib/features/tasks/view-models.ts';

import { fakeWorkItem } from '../../../support/fake/vitest.ts';

afterEach(() => vi.unstubAllGlobals());

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const call = (f: ReturnType<typeof vi.fn>) => {
	const [url, init] = f.mock.calls[0] as [string, RequestInit];
	return {
		url: new URL(url, 'http://x'),
		method: init.method,
		body: init.body ? (JSON.parse(String(init.body)) as unknown) : undefined,
		command: new Headers(init.headers).get('X-Command-Id')
	};
};
const stub = (res: Response) => {
	const f = vi.fn().mockResolvedValue(res);
	vi.stubGlobal('fetch', f);
	return f;
};

const pick = <T, K extends keyof T>(record: T, keys: readonly K[]) =>
	Object.fromEntries(keys.map((k) => [k, record[k]])) as Pick<T, K>;

type Schema = { enum?: string[]; allOf?: Schema[]; items?: Schema };
type Parameter = { name?: string; schema?: Schema };
const doc = parse(readFileSync('src/lib/api/generated/openapi.yaml', 'utf8')) as {
	paths: Record<string, Record<string, { parameters: Parameter[]; 'x-list-key'?: string }>>;
};
const operation = doc.paths['/api/v1/tasks/work-items'].get;
const goEnum = (name: string) => {
	const s = operation.parameters.find((p) => p.name === name)?.schema;
	return s?.items?.enum ?? s?.allOf?.flatMap((a) => a.enum ?? []);
};

describe("the config is Go's tasks.work_items list", () => {
	it('is registered under Go’s key and offers exactly Go’s sorts, soonest due first', () => {
		expect(TASKS_LIST.key).toBe(operation['x-list-key']);
		const sort = typeof TASKS_LIST.sort === 'function' ? null : TASKS_LIST.sort;
		expect(sort?.options).toEqual([
			{ value: 'due:asc', label: 'Due (soonest first)' },
			{ value: 'created:desc', label: 'Newest first' },
			{ value: 'priority:desc', label: 'Most urgent first' }
		]);
		expect(sort?.options.map((o) => o.value)).toEqual(goEnum('sort'));
	});

	it('the state, type and priority choices are Go’s values', () => {
		for (const key of ['state', 'type', 'priority']) {
			const found = TASKS_LIST.fields.find((f) => f.key === key);
			expect(found?.type).toBe('multi-select');
			expect((found as { options: { value: string }[] }).options.map((o) => o.value)).toEqual(
				goEnum(key)
			);
		}
	});

	it('every filter key is a parameter of Go’s list, and no person is in the URL', () => {
		const names = operation.parameters.map((p) => p.name);
		for (const key of Object.keys(TASKS_LIST.url)) expect(names).toContain(key);
		for (const key of Object.keys(TASKS_LIST.page ?? {})) expect(names).toContain(key);
		expect(Object.keys(TASKS_LIST.url)).toEqual([
			'state',
			'type',
			'priority',
			'open',
			'due_from',
			'due_to'
		]);
		expect(Object.keys(TASKS_LIST.page ?? {})).toEqual(['assignee', 'team']);
	});

	it('the people filters are offered only to someone who may search for a task’s member', () => {
		expect(taskListFields(MemberFieldStub).map((f) => f.key)).toEqual(
			expect.arrayContaining(['assignee', 'team'])
		);
		expect(taskListFields().map((f) => f.key)).toEqual(['state', 'type', 'priority', 'due']);
	});
});

describe('the list query', () => {
	it('sends the filters, the people and the sort; empty ones are left out', () => {
		expect(
			taskListParams(
				{
					state: ['pending', 'overdue'],
					type: ['manual'],
					priority: [],
					open: 'true',
					due_from: '2026-12-01',
					due_to: '2026-12-20'
				},
				{ assignee: [U(1)], team: U(2) },
				'priority:desc'
			)
		).toEqual({
			state: ['pending', 'overdue'],
			type: ['manual'],
			open: true,
			due_from: '2026-12-01',
			due_to: '2026-12-20',
			assignee: [U(1)],
			team: U(2),
			sort: 'priority:desc'
		});
		expect(taskListParams({})).toEqual({ open: true });
	});

	it('the gateway repeats multi values and reads back the sort Go applied', async () => {
		const f = stub(json({ items: [], has_more: false, sort: 'created:desc' }));
		const page = await listWorkItems({ state: ['pending', 'overdue'], sort: 'created:desc' });
		expect(call(f).url.pathname).toBe('/api/v1/tasks/work-items');
		expect(call(f).url.searchParams.getAll('state')).toEqual(['pending', 'overdue']);
		expect(page.meta?.sort).toBe('created:desc');
	});
});

describe('open tasks by default', () => {
	it('shows open tasks until the person asks for all, and the URL says which', () => {
		expect(openOnly({})).toBe(true);
		expect(taskListParams({ open: 'false' })).toEqual({});
		expect(openChoicePatch(null, {})).toEqual({ open: 'false' });
		expect(openChoicePatch('open', { open: 'false' })).toEqual({ open: undefined });
	});

	it('a chosen state is not narrowed to open ones unless the person says so', () => {
		// Go ANDs the two: finished states with open=true would list nothing
		expect(taskListParams({ state: ['completed'] })).toEqual({ state: ['completed'] });
		expect(openChoicePatch('open', { state: ['pending'] })).toEqual({ open: 'true' });
		expect(taskListParams({ state: ['pending'], open: 'true' })).toMatchObject({ open: true });
	});

	it('an empty list says why, without saying whose tasks the person sees', () => {
		expect(taskListEmpty({ narrowed: true, open: true }).title).toBe('No tasks match');
		expect(taskListEmpty({ narrowed: false, open: true }).title).toBe('No open tasks');
		expect(taskListEmpty({ narrowed: false, open: false }).title).toBe('No tasks yet');
		for (const open of [true, false]) {
			expect(taskListEmpty({ narrowed: false, open }).description).not.toMatch(/to you|by you/);
		}
	});
});

describe('refusals', () => {
	it('the line for an unnamed refusal blames no one and names no backend', () => {
		expect(TASK_REFUSED).not.toMatch(/\bGo\b|person|assignee|team/i);
		for (const name of ['NewTaskSheet', 'ReassignTaskDialog']) {
			const source = readFileSync(`src/lib/features/tasks/components/${name}.svelte`, 'utf8');
			expect(source).toContain('errorLines={{ 422: TASK_REFUSED }}');
		}
	});

	it('the current holder is not offered again', () => {
		const options = [{ value: U(1) }, { value: U(2) }];
		expect(otherMembers(options, U(1))).toEqual([{ value: U(2) }]);
		expect(otherMembers(options, undefined)).toEqual(options);
	});
});

describe('a row', () => {
	it('names the task, its holder, type and priority, when it is due and its state', () => {
		const task = fakeWorkItem({
			id: U(3),
			title: 'Call the stockist',
			type: 'follow_up',
			priority: 'urgent',
			state: 'overdue',
			assigned_to_membership_id: U(1),
			due_at: '2026-12-01T04:30:00Z'
		});
		const row = taskRow(task, 'Asha Rao');
		expect(row).toMatchObject({
			id: U(3),
			title: 'Call the stockist',
			sub: 'Asha Rao · Follow-up · Urgent priority',
			state: { label: 'Overdue', variant: 'danger' }
		});
		expect(row.due).toMatch(/^Due .*2026/);
	});
});

describe('actions are offered only when permitted and legal', () => {
	const all = { manage: true, reassign: true };
	it.each([
		['pending', ['start', 'complete', 'reassign', 'cancel']],
		['in_progress', ['complete', 'reassign', 'cancel']],
		['overdue', ['complete', 'reassign', 'cancel']],
		['completed', []],
		['cancelled', []]
	] as const)('%s', (state, expected) => {
		expect(taskActions(state, all)).toEqual(expected);
	});

	it('manage and reassign are separate permissions', () => {
		expect(taskActions('pending', { manage: false, reassign: true })).toEqual(['reassign']);
		expect(taskActions('pending', { manage: true, reassign: false })).toEqual([
			'start',
			'complete',
			'cancel'
		]);
		expect(taskActions('pending', { manage: false, reassign: false })).toEqual([]);
	});
});

describe('the forms', () => {
	// what the person typed: the record's own fields come from the generated record, the day and time are the form's
	const form = () => {
		const typed = fakeWorkItem({
			title: '  Call the stockist  ',
			description: '',
			type: 'manual',
			priority: 'medium',
			assigned_to_membership_id: U(1)
		});
		return {
			...pick(typed, ['title', 'description', 'type', 'priority', 'assigned_to_membership_id']),
			due_date: '2026-12-21',
			due_time: '10:00',
			review_required: false,
			reviewer_membership_id: '',
			remind_before_minutes: '0' as const
		};
	};

	it('a new task needs a title, an assignee, a day and a time', () => {
		expect(createTaskSchema.safeParse(form()).success).toBe(true);
		const bad = createTaskSchema.safeParse({
			...form(),
			title: ' ',
			assigned_to_membership_id: '',
			due_date: '',
			due_time: ''
		});
		expect(bad.error?.issues.map((i) => i.path[0])).toEqual([
			'title',
			'assigned_to_membership_id',
			'due_date',
			'due_time'
		]);
	});

	it('the day and time are India time; an empty description is not sent', () => {
		expect(createTaskRequest(createTaskSchema.parse(form()))).toEqual({
			title: 'Call the stockist',
			type: 'manual',
			priority: 'medium',
			assigned_to_membership_id: U(1),
			due_at: '2026-12-21T04:30:00.000Z'
		});
	});

	it('a reassignment needs a new assignee; the reason is optional', () => {
		expect(reassignTaskSchema.safeParse({ new_assignee_membership_id: '' }).success).toBe(false);
		expect(reassignTaskSchema.safeParse({ new_assignee_membership_id: U(2) }).success).toBe(true);
	});
});

describe('lengths are counted in bytes, as Go counts them', () => {
	const reassign = (reason: string) =>
		reassignTaskSchema.safeParse({ new_assignee_membership_id: U(2), reason }).success;
	const create = (patch: { title?: string; description?: string }) =>
		createTaskSchema.safeParse({
			title: 'T',
			type: 'manual',
			priority: 'low',
			assigned_to_membership_id: U(1),
			due_date: '2026-12-21',
			due_time: '10:00',
			review_required: false,
			reviewer_membership_id: '',
			remind_before_minutes: '0',
			...patch
		}).success;

	it('a title takes 200 bytes, a description 4000, a reassignment reason 1000', () => {
		expect(create({ title: 'é'.repeat(100) })).toBe(true);
		expect(create({ title: 'é'.repeat(101) })).toBe(false);
		expect(create({ description: 'é'.repeat(2000) })).toBe(true);
		expect(create({ description: 'é'.repeat(2001) })).toBe(false);
		expect(reassign('é'.repeat(500))).toBe(true);
		expect(reassign('é'.repeat(501))).toBe(false);
	});

	it('the cancel dialog counts bytes to the same 1000', () => {
		const source = readFileSync('src/lib/features/tasks/components/TaskDetail.svelte', 'utf8');
		expect(source).toContain('reasonMaxBytes={REASON_MAX_BYTES}');
		expect(source).toContain('reasonMaxLength={REASON_MAX_BYTES}');
	});
});

describe('the writes carry their command id', () => {
	const answer = () => json(fakeWorkItem({ id: U(3), state: 'in_progress' }));

	it('reads one task', async () => {
		const f = stub(answer());
		await getWorkItem(U(3));
		expect(call(f).url.pathname).toBe(`/api/v1/tasks/work-items/${U(3)}`);
	});

	it('creates', async () => {
		const f = stub(json({ work_item_id: U(3) }, 201));
		const body = createTaskRequest(
			createTaskSchema.parse({
				title: 'T',
				type: 'manual',
				priority: 'low',
				assigned_to_membership_id: U(1),
				due_date: '2026-12-21',
				due_time: '10:00',
				review_required: false,
				reviewer_membership_id: '',
				remind_before_minutes: '0'
			})
		);
		await expect(createWorkItem(body, 'cmd-1')).resolves.toMatchObject({ work_item_id: U(3) });
		expect(call(f)).toMatchObject({ method: 'POST', command: 'cmd-1', body });
	});

	it.each([
		['start', () => startWorkItem(U(3), 'cmd-2'), {}],
		['complete', () => completeWorkItem(U(3), 'cmd-2'), {}],
		['cancel', () => cancelWorkItem(U(3), 'Not needed', 'cmd-2'), { reason: 'Not needed' }],
		[
			'reassign',
			() => reassignWorkItem(U(3), { new_assignee_membership_id: U(2) }, 'cmd-2'),
			{ new_assignee_membership_id: U(2) }
		]
	])('%s', async (verb, run, body) => {
		const f = stub(answer());
		await run();
		expect(call(f).url.pathname).toBe(`/api/v1/tasks/work-items/${U(3)}/${verb}`);
		expect(call(f)).toMatchObject({ method: 'POST', command: 'cmd-2', body });
	});
});

describe('the My and Team views', () => {
	it('asks for the counts of the tasks the view lists', () => {
		expect(taskCountsParams(true, true)).toEqual({ mine: true });
		expect(taskCountsParams(true, false)).toEqual({ include_team: true });
		expect(taskCountsParams(false, false)).toEqual({});
	});

	it('shows a count per open state, zeroes included', () => {
		const counts = { total_pending: 3, total_in_progress: 0, overdue: 2 };
		expect(
			taskCountBadges({ ...counts, today: 0, upcoming: 0, completed_today: 0 }).map((b) => b.label)
		).toEqual(['Pending 3', 'In progress 0', 'Overdue 2']);
	});
});
