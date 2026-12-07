/**
 * ADR 0076 L8: a leaver who managed people. `POST /users/{userId}/reports/transfer {manager_id?, reason}`
 * answers `{ moved, skipped }`; the UI prompts, defaulting to the leaver's own manager, and never blocks
 * the deactivation.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { transferReports } from '#lib/features/users/api.ts';
import { transferReportsRequestSchema } from '#lib/features/users/schemas.ts';
import {
	reportsToInactiveManagerIn,
	reportsTransferSummary,
	stuckIdsOf,
	isTransferTarget
} from '#lib/features/users/view-models-lifecycle.ts';
import type { UserDto } from '#lib/features/users/types.ts';
import { fake, fakeMember } from '../../../support/fake/vitest.ts';
import { TransferReportsResponse } from '../../../../src/lib/api/generated/openapi-zod.ts';

afterEach(() => vi.unstubAllGlobals());

/** Go sends membership ids as UUIDs; the generated schema holds the answer to that. */
const R1 = '00000000-0000-4000-8000-0000000000d1';
const R2 = '00000000-0000-4000-8000-0000000000d2';

const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

// the short ids ('boss', 'r1') are what the assertions read: not held to Go's UUIDs
const member = (id: string, over: Partial<UserDto> = {}): UserDto =>
	fakeMember(
		{
			membership_id: id,
			first_name: id.toUpperCase(),
			last_name: 'Test',
			status: 'active',
			...over
		},
		{ include: [], lenient: true }
	) as UserDto;
const transferred = (
	moved: string[],
	skipped: Array<{
		user_id: string;
		code: 'manager_not_eligible' | 'insufficient_rank' | 'forbidden';
	}> = []
) => fake(TransferReportsResponse, { moved, skipped }, { lenient: true });

describe('transferReports gateway', () => {
	it('posts the manager and reason to the leaver and answers { moved, skipped }', async () => {
		const fetchMock = vi
			.fn()
			.mockResolvedValue(json(transferred([R1], [{ user_id: R2, code: 'insufficient_rank' }])));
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
		const fetchMock = vi.fn().mockResolvedValue(json(transferred([])));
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
		member('leaver', { status: 'left', reports_to: 'boss' }),
		member('r1', { reports_to: 'leaver' }),
		member('r2', { reports_to: 'leaver' }),
		member('x')
	];

	it('flags exactly the members Go lists under manager=left (no guess from a roster)', () => {
		const stuck = stuckIdsOf([roster[2]!]);
		expect(reportsToInactiveManagerIn(roster[2]!, stuck)).toBe(true);
		expect(reportsToInactiveManagerIn(roster[1]!, stuck)).toBe(false);
		expect(reportsToInactiveManagerIn(roster[4]!, stuck)).toBe(false);
	});

	it('isTransferTarget accepts an inactive member, never a leaver', () => {
		const pool = [
			member('on'),
			member('off', { status: 'inactive' }),
			member('gone', { status: 'left' }),
			member('leaver', { status: 'left' })
		];
		expect(pool.filter(isTransferTarget(pool[3]!)).map((u) => u.membership_id)).toEqual([
			'on',
			'off'
		]);
	});

	it('offers every active member except the leaver as the new manager', () => {
		// a predicate over the directory's hits (the picker's `keep`), never a whole roster
		expect(roster.filter(isTransferTarget(roster[1]!)).map((u) => u.membership_id)).toEqual([
			'boss',
			'r1',
			'r2',
			'x'
		]);
	});

	it('a clean transfer is a success; skipped reports are named and warn', () => {
		const clean = reportsTransferSummary(transferred(['r1', 'r2']), roster);
		expect(clean.variant).toBe('success');
		expect(clean.message).toBe('2 reports moved');
		const partial = reportsTransferSummary(
			transferred(['r1'], [{ user_id: 'r2', code: 'insufficient_rank' }]),
			roster
		);
		expect(partial.variant).toBe('warning');
		expect(partial.message).toBe('1 report moved, 1 skipped');
		expect(partial.skipped).toEqual([
			{
				name: 'R2 Test',
				why: 'You do not outrank this member, so you cannot change their manager.'
			}
		]);
	});
});
