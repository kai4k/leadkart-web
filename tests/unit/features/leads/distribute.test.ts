import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '#lib/api/api-errors.ts';
import { BulkAssignLeadsResponse } from '#lib/api/generated/openapi-zod.ts';
import { fake } from '../../../support/fake/vitest.ts';
import { leadBulkActions } from '#lib/features/leads/bulk-actions.ts';
import { distribute, notMoved, splitEvenly } from '#lib/features/leads/handover/service.ts';
import { distributionSummary } from '#lib/features/leads/handover/view-models.ts';
import type { BulkAssignResult } from '#lib/features/leads/handover/schemas.ts';

const ids = (n: number) => Array.from({ length: n }, (_, i) => `lead-${i + 1}`);
const done = (assigned: number, skipped: BulkAssignResult['skipped'] = []): BulkAssignResult => ({
	// The split's ids here are readable stand-ins, not UUIDs, so only the batch comes from the generator.
	...fake(BulkAssignLeadsResponse, {
		batch_id: '00000000-0000-4000-8000-000000000001',
		skipped: []
	}),
	assigned,
	skipped,
	remaining: 0
});

describe('distribute splits the selection evenly over the chosen members', () => {
	it('contiguous runs in list order, the first members taking the extra', () => {
		expect(splitEvenly(ids(7), ['a', 'b', 'c'])).toEqual([
			{ memberId: 'a', leadIds: ['lead-1', 'lead-2', 'lead-3'] },
			{ memberId: 'b', leadIds: ['lead-4', 'lead-5'] },
			{ memberId: 'c', leadIds: ['lead-6', 'lead-7'] }
		]);
	});

	it('one member is a plain assign', () => {
		expect(splitEvenly(ids(3), ['a'])).toEqual([{ memberId: 'a', leadIds: ids(3) }]);
	});

	it('more members than leads: no empty call', () => {
		expect(splitEvenly(ids(2), ['a', 'b', 'c']).map((s) => s.memberId)).toEqual(['a', 'b']);
		expect(splitEvenly(ids(2), [])).toEqual([]);
	});

	it('sends one bulk-assign write per member, each with its share and the reason', async () => {
		const assign = vi.fn((req: { lead_ids?: string[] }) =>
			Promise.resolve(done(req.lead_ids?.length ?? 0))
		);
		const shares = await distribute(ids(5), ['a', 'b'], 'pool', String, assign);
		expect(assign).toHaveBeenCalledTimes(2);
		expect(assign.mock.calls[0]![0]).toEqual({
			to_assignee_membership_id: 'a',
			reason: 'pool',
			lead_ids: ['lead-1', 'lead-2', 'lead-3']
		});
		expect(shares.map((s) => s.result?.assigned)).toEqual([3, 2]);
		expect(notMoved(shares)).toEqual([]);
	});

	it('an ineligible member is refused with the sentence; the others still get theirs', async () => {
		const assign = vi.fn((req: { to_assignee_membership_id: string; lead_ids?: string[] }) =>
			req.to_assignee_membership_id === 'a'
				? Promise.reject(new ApiError(422, undefined, 'assignee_not_eligible'))
				: Promise.resolve(done(req.lead_ids?.length ?? 0))
		);
		const shares = await distribute(
			ids(4),
			['a', 'b'],
			'pool',
			() => 'That person cannot take leads.',
			assign
		);
		expect(shares[0]).toMatchObject({ memberId: 'a', error: 'That person cannot take leads.' });
		expect(shares[1]!.result?.assigned).toBe(2);
		expect(notMoved(shares)).toEqual(['lead-1', 'lead-2']);
		const summary = distributionSummary(
			shares,
			(m) => `Member ${m}`,
			(l) => l
		);
		expect(summary.message).toBe('2 leads handed out: 2 to Member b');
		expect(summary.variant).toBe('warning');
		expect(summary.skipped).toEqual([{ name: 'Member a', why: 'That person cannot take leads.' }]);
	});

	it('names a skipped lead and why', () => {
		const shares = [
			{
				memberId: 'a',
				leadIds: ids(2),
				result: done(1, [{ lead_id: 'lead-2', code: 'lead_moved' }])
			}
		];
		expect(notMoved(shares)).toEqual(['lead-2']);
		const summary = distributionSummary(
			shares,
			() => 'Neha',
			(l) => `Lead ${l}`
		);
		expect(summary.skipped[0]).toMatchObject({ name: 'Lead lead-2' });
	});
});

describe('the leads list has one bulk bar', () => {
	const open = vi.fn();
	it('Hand out is one more action of the same bar, on the Unassigned view with assign', () => {
		const ids = leadBulkActions({ manage: true, assign: true, distribute: true }, open).map(
			(a) => a.id
		);
		expect(ids).toEqual(['reassign', 'distribute', 'stage', 'temperature', 'follow-up']);
	});
	it('is absent elsewhere and without assign', () => {
		expect(leadBulkActions({ manage: true, assign: true }, open).map((a) => a.id)).not.toContain(
			'distribute'
		);
		expect(
			leadBulkActions({ manage: true, assign: false, distribute: true }, open).map((a) => a.id)
		).not.toContain('distribute');
	});
});
