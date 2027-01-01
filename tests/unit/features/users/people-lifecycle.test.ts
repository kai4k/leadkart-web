/**
 * ADR 0076 G4d: the directory filters (`reports_to`, `manager`, `role`), `GET /users/names` for attribution and
 * `GET /users/{id}/reporting-history`, held to the generated Go contract.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	getMemberNames,
	listAllUsers,
	listReportingHistory,
	assignManager,
	createUser
} from '#lib/features/users/api.ts';
import { createUserRequestSchema, type MemberName } from '#lib/features/users/schemas.ts';
import {
	attributionName,
	historyEntries,
	memberFilterOptions,
	reportsToLeaverIn,
	stuckIdsOf
} from '#lib/features/users/view-models-lifecycle.ts';
import { fake, fakeMember } from '../../../support/fake/vitest.ts';
import { ReportingChangeDto } from '../../../../src/lib/api/generated/openapi-zod.ts';

afterEach(() => vi.unstubAllGlobals());

const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
// the list answer's UserDto has these three as strings, never absent
const member = (n: number, over: Record<string, unknown> = {}) => ({
	...fakeMember(
		{
			membership_id: U(n),
			person_id: U(n + 5000),
			email: `m${n}@x.test`,
			first_name: `First${n}`,
			last_name: 'Last',
			status: 'active',
			role_ids: [],
			...over
		},
		{ include: [] }
	),
	designation: '',
	department: '',
	status_message: '',
	...over
});
const query = (fetchMock: ReturnType<typeof vi.fn>, call = 0) =>
	new URL(String(fetchMock.mock.calls[call]![0]), 'http://x').searchParams;

describe('GET /users filters', () => {
	it('sends manager=left and role as Go spells them', async () => {
		const fetchMock = vi.fn().mockResolvedValue(json({ users: [], has_more: false }));
		vi.stubGlobal('fetch', fetchMock);
		await listAllUsers('active', undefined, { manager: 'left', role: U(9) });
		const q = query(fetchMock);
		expect(q.get('manager')).toBe('left');
		expect(q.get('role')).toBe(U(9));
		expect(q.has('reports_to')).toBe(false);
	});

	it('reports_to names its status: Go lists every status only when none is named, so the web says all', async () => {
		const fetchMock = vi.fn().mockResolvedValue(json({ users: [], has_more: false }));
		vi.stubGlobal('fetch', fetchMock);
		await listAllUsers('all', undefined, { reports_to: U(1) });
		const q = query(fetchMock);
		expect(q.get('reports_to')).toBe(U(1));
		expect(q.get('status')).toBe('all');
	});

	it('no filter sends none of the three', async () => {
		const fetchMock = vi.fn().mockResolvedValue(json({ users: [], has_more: false }));
		vi.stubGlobal('fetch', fetchMock);
		await listAllUsers();
		const q = query(fetchMock);
		for (const k of ['reports_to', 'manager', 'role']) expect(q.has(k)).toBe(false);
	});
});

describe('stuck reports (the leaver screen)', () => {
	const a = member(2, { reports_to: U(1) });
	const b = member(3, { reports_to: U(1) });
	const c = member(4, { reports_to: U(7) });

	it('the flag is membership of the manager=left answer, not a guess from a roster', () => {
		const stuck = stuckIdsOf([a, b]);
		expect(reportsToLeaverIn(a, stuck)).toBe(true);
		expect(reportsToLeaverIn(c, stuck)).toBe(false);
	});
});

describe('memberFilterOptions (the audit "who did it" picker)', () => {
	it('lists everyone, a member who has left reads "(left)" and still has a trail', () => {
		const opts = memberFilterOptions([
			member(1),
			member(2, { status: 'left', first_name: 'Ravi' }),
			member(3, { status: 'inactive', first_name: 'Sia' })
		]);
		expect(opts).toEqual([
			{ value: U(1), label: 'First1 Last' },
			{ value: U(2), label: 'Ravi Last (left)' },
			{ value: U(3), label: 'Sia Last · Inactive' }
		]);
	});
});

describe('GET /users/names', () => {
	it('asks once for up to 100 ids, each id once, and answers a lookup by id', async () => {
		const fetchMock = vi.fn().mockResolvedValue(
			json({
				names: [
					{ id: U(1), display_name: 'Asha Rao', status: 'active' },
					{ id: U(2), display_name: 'Ravi K', status: 'left' },
					{ id: U(5), display_name: 'Sia P', status: 'inactive' }
				]
			})
		);
		vi.stubGlobal('fetch', fetchMock);
		const names = await getMemberNames([U(1), U(2), U(1)]);
		expect(fetchMock).toHaveBeenCalledTimes(1);
		const q = query(fetchMock);
		expect(q.get('ids')).toBe(`${U(1)},${U(2)}`);
		expect(names.get(U(2))).toEqual({ id: U(2), display_name: 'Ravi K', status: 'left' });
		// the one name rule: a member who has left reads "(left)"
		expect(attributionName(names, U(1))).toBe('Asha Rao');
		expect(attributionName(names, U(2))).toBe('Ravi K (left)');
		// attributionName marks only a member who left: a switched-off member is still a plain name
		expect(attributionName(names, U(5))).toBe('Sia P');
		// absent from Go's answer (foreign or unknown): never a raw id on screen
		expect(attributionName(names, U(3))).toBe('Unknown member');
	});

	it('splits more than 100 ids over several calls (Go answers 400 too_many_ids above 100)', async () => {
		const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(json({ names: [] })));
		vi.stubGlobal('fetch', fetchMock);
		await getMemberNames(Array.from({ length: 230 }, (_, i) => U(i + 1)));
		expect(fetchMock).toHaveBeenCalledTimes(3);
		expect(query(fetchMock, 0).get('ids')!.split(',')).toHaveLength(100);
		expect(query(fetchMock, 2).get('ids')!.split(',')).toHaveLength(30);
	});

	it('no ids is no call (Go answers 400 ids_required)', async () => {
		const fetchMock = vi.fn();
		vi.stubGlobal('fetch', fetchMock);
		expect((await getMemberNames([])).size).toBe(0);
		expect(fetchMock).not.toHaveBeenCalled();
	});
});

describe('GET /users/{id}/reporting-history', () => {
	const change = (n: number, over: Record<string, unknown> = {}) =>
		fake(ReportingChangeDto, {
			id: U(600 + n),
			by_support: false,
			changed_at: `2026-11-2${n}T09:00:00Z`,
			...over
		});

	it('reads a keyset page of changes', async () => {
		const fetchMock = vi.fn().mockResolvedValue(
			json({
				changes: [change(1, { manager_id: U(2), previous_manager_id: U(3), changed_by: U(4) })],
				has_more: true,
				next_cursor: 'c2'
			})
		);
		vi.stubGlobal('fetch', fetchMock);
		const page = await listReportingHistory(U(1), { cursor: 'c1', page_size: 25 });
		const url = new URL(String(fetchMock.mock.calls[0]![0]), 'http://x');
		expect(url.pathname).toBe(`/api/v1/users/${U(1)}/reporting-history`);
		expect(url.searchParams.get('cursor')).toBe('c1');
		expect(url.searchParams.get('page_size')).toBe('25');
		expect(page.items).toHaveLength(1);
		expect(page.next_cursor).toBe('c2');
	});

	it('rows read as who moved whom, with LeadKart support never an operator name', () => {
		const names = new Map<string, MemberName>([
			[U(2), { id: U(2), display_name: 'New Boss', status: 'active' }],
			[U(3), { id: U(3), display_name: 'Old Boss', status: 'left' }],
			[U(4), { id: U(4), display_name: 'HR Hina', status: 'active' }]
		]);
		const rows = historyEntries(
			[
				change(1, {
					manager_id: U(2),
					previous_manager_id: U(3),
					changed_by: U(4),
					reason: 'Reorg',
					batch_id: U(700)
				}),
				change(2, { manager_id: U(2), by_support: true }),
				change(3, { previous_manager_id: U(2), changed_by: U(4) })
			],
			names
		);
		expect(rows[0]).toMatchObject({
			summary: 'Moved from Old Boss (left) to New Boss',
			by: 'HR Hina',
			reason: 'Reorg',
			batch: true
		});
		expect(rows[1]).toMatchObject({ summary: 'Reports to New Boss', by: 'LeadKart support' });
		expect(rows[1]!.by).not.toMatch(/operator/i);
		expect(rows[2]).toMatchObject({ summary: 'Manager removed (was New Boss)', by: 'HR Hina' });
		expect(rows[2]!.reason).toBeUndefined();
	});
});

describe('add member: the optional "Reports to"', () => {
	const base = { email: 'a@b.co', password: 'Sup3rSecret!', first_name: 'A', last_name: 'B' };
	it('nothing picked is a blank manager the form can hold; the gateway then leaves it out of the body', async () => {
		const out = createUserRequestSchema.parse({ ...base, manager_id: '', manager_reason: '  ' });
		expect(out).toMatchObject({ manager_id: '', manager_reason: '' });
		expect(out.manager_id).toBe('');
		const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(json({ id: U(1) }, 201)));
		vi.stubGlobal('fetch', fetchMock);
		await createUser(out);
		const sent = JSON.parse(String((fetchMock.mock.calls[0]![1] as RequestInit).body));
		expect(sent).not.toHaveProperty('manager_id');
		expect(sent).not.toHaveProperty('manager_reason');
		// a reason with no manager is no reason
		await createUser(createUserRequestSchema.parse({ ...base, manager_reason: 'orphan' }));
		const second = JSON.parse(String((fetchMock.mock.calls[1]![1] as RequestInit).body));
		expect(second).not.toHaveProperty('manager_reason');
	});
	it('a manager that is not an id is refused before it is sent', () => {
		expect(createUserRequestSchema.safeParse({ ...base, manager_id: 'nobody' }).success).toBe(
			false
		);
	});
	it('a picked manager and a trimmed reason go through; a reason over 500 bytes does not', () => {
		const out = createUserRequestSchema.parse({
			...base,
			manager_id: U(2),
			manager_reason: '  Joins the team '
		});
		expect(out).toMatchObject({ manager_id: U(2), manager_reason: 'Joins the team' });
		expect(
			createUserRequestSchema.safeParse({
				...base,
				manager_id: U(2),
				manager_reason: 'x'.repeat(501)
			}).success
		).toBe(false);
	});
});

describe('manager writes', () => {
	it('PUT manager carries the optional reason', async () => {
		const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
		vi.stubGlobal('fetch', fetchMock);
		await assignManager(U(1), { manager_id: U(2), reason: 'Reorg' });
		const init = fetchMock.mock.calls[0]![1] as RequestInit;
		expect(init.method).toBe('PUT');
		expect(JSON.parse(String(init.body))).toEqual({ manager_id: U(2), reason: 'Reorg' });
	});

	it('POST /users can name the manager and why', async () => {
		const fetchMock = vi.fn().mockResolvedValue(json({ id: U(1) }, 201));
		vi.stubGlobal('fetch', fetchMock);
		await createUser({
			email: 'new@x.test',
			password: 'Sup3rSecret!',
			first_name: 'New',
			last_name: 'Hire',
			manager_id: U(2),
			manager_reason: 'Joins the team'
		});
		const init = fetchMock.mock.calls[0]![1] as RequestInit;
		expect(JSON.parse(String(init.body))).toMatchObject({
			manager_id: U(2),
			manager_reason: 'Joins the team'
		});
	});
});
