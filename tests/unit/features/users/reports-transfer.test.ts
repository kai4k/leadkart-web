/**
 * ADR 0076 L8: a leaver who managed people. `POST /users/{userId}/reports/transfer {manager_id?, reason}`
 * answers `{ moved, skipped }`; the UI prompts, defaulting to the leaver's own manager, and never blocks
 * the deactivation.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { transferReports } from '#lib/features/users/api.ts';
import { transferReportsRequestSchema } from '#lib/features/users/schemas.ts';
import {
	directReportsOf,
	reportsToInactiveManager,
	transferSummary,
	transferTargets
} from '#lib/features/users/view-models-lifecycle.ts';
import type { UserDto } from '#lib/features/users/types.ts';

afterEach(() => vi.unstubAllGlobals());

/** Go sends membership ids as UUIDs; the generated schema holds the answer to that. */
const R1 = '00000000-0000-4000-8000-0000000000d1';
const R2 = '00000000-0000-4000-8000-0000000000d2';

const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const member = (id: string, over: Partial<UserDto> = {}): UserDto =>
	({
		membership_id: id,
		first_name: id.toUpperCase(),
		last_name: 'Test',
		email: `${id}@x.test`,
		status: 'active',
		role_ids: [],
		reports_to: null,
		...over
	}) as unknown as UserDto;

describe('transferReports gateway', () => {
	it('posts the manager and reason to the leaver and answers { moved, skipped }', async () => {
		const fetchMock = vi
			.fn()
			.mockResolvedValue(
				json({ moved: [R1], skipped: [{ user_id: R2, code: 'insufficient_rank' }] })
			);
		vi.stubGlobal('fetch', fetchMock);
		const out = await transferReports('leaver', { manager_id: 'mgr', reason: 'left the company' });
		expect(fetchMock.mock.calls[0]![0]).toBe('/api/v1/users/leaver/reports/transfer');
		const init = fetchMock.mock.calls[0]![1] as RequestInit;
		expect(init.method).toBe('POST');
		expect(JSON.parse(String(init.body))).toEqual({
			manager_id: 'mgr',
			reason: 'left the company'
		});
		expect(out).toEqual({ moved: [R1], skipped: [{ user_id: R2, code: 'insufficient_rank' }] });
	});

	it('without a manager the body carries no manager_id (Go uses the effective manager)', async () => {
		const fetchMock = vi.fn().mockResolvedValue(json({ moved: [], skipped: [] }));
		vi.stubGlobal('fetch', fetchMock);
		await transferReports('leaver', { reason: 'left' });
		const init = fetchMock.mock.calls[0]![1] as RequestInit;
		expect(JSON.parse(String(init.body))).toEqual({ reason: 'left' });
	});
});

describe('transferReportsRequestSchema', () => {
	it('a reason is required, and a manager is optional', () => {
		expect(transferReportsRequestSchema.safeParse({ reason: '  ' }).success).toBe(false);
		expect(transferReportsRequestSchema.safeParse({ reason: 'left' }).success).toBe(true);
	});
});

describe('view model', () => {
	const roster = [
		member('boss'),
		member('leaver', { status: 'inactive', reports_to: 'boss' }),
		member('r1', { reports_to: 'leaver' }),
		member('r2', { reports_to: 'leaver' }),
		member('x')
	];

	it('finds the direct reports', () => {
		expect(directReportsOf(roster[1]!, roster).map((u) => u.membership_id)).toEqual(['r1', 'r2']);
		expect(directReportsOf(roster[4]!, roster)).toEqual([]);
	});

	it('flags a member whose manager is inactive (and nobody else)', () => {
		expect(reportsToInactiveManager(roster[2]!, roster)).toBe(true);
		expect(reportsToInactiveManager(roster[1]!, roster)).toBe(false);
		expect(reportsToInactiveManager(roster[4]!, roster)).toBe(false);
	});

	it('against an active-only roster a manager who is not on it is inactive (nobody is deleted)', () => {
		const active = roster.filter((u) => u.status === 'active');
		expect(reportsToInactiveManager(active[1]!, active, true)).toBe(true); // r1 -> leaver, not listed
		expect(reportsToInactiveManager(active[0]!, active, true)).toBe(false); // boss: no manager
		expect(reportsToInactiveManager(active[1]!, active)).toBe(false); // unknown: not claimed
	});

	it('offers every active member except the leaver as the new manager', () => {
		expect(transferTargets(roster[1]!, roster).map((u) => u.membership_id)).toEqual([
			'boss',
			'r1',
			'r2',
			'x'
		]);
	});

	it('a clean transfer is a success; skipped reports are named and warn', () => {
		const clean = transferSummary({ moved: ['r1', 'r2'], skipped: [] }, roster);
		expect(clean.variant).toBe('success');
		expect(clean.message).toBe('2 reports moved');
		const partial = transferSummary(
			{ moved: ['r1'], skipped: [{ user_id: 'r2', code: 'insufficient_rank' }] },
			roster
		);
		expect(partial.variant).toBe('warning');
		expect(partial.message).toBe('1 report moved, 1 could not be moved');
		expect(partial.skipped).toEqual([
			{
				name: 'R2 Test',
				why: 'You do not outrank this member, so you cannot change their manager.'
			}
		]);
	});
});
