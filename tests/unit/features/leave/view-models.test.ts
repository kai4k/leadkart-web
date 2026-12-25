import { describe, expect, it } from 'vitest';
import {
	applyBody,
	cancellable,
	dayLabel,
	days,
	period,
	typeBody,
	typeForm
} from '#lib/features/leave/view-models.ts';
import { adjustFormSchema, applyFormSchema } from '#lib/features/leave/schemas.ts';

describe('leave amounts', () => {
	it('reads half days as days', () => {
		expect([0, 1, 2, 25, -3].map(days)).toEqual(['0', '½', '1', '12½', '−1½']);
		expect([1, 2, 3].map(dayLabel)).toEqual(['½ day', '1 day', '1½ days']);
	});

	it('round-trips a type form in half days and drops the quota of an unlimited type', () => {
		const form = { ...typeForm(null), code: 'CL', name: 'Casual', quota_days: '12.5' };
		expect(typeBody(form).yearly_quota_half_days).toBe(25);
		expect(typeBody({ ...form, unlimited: true }).yearly_quota_half_days).toBe(0);
	});
});

describe('leave requests', () => {
	const span = { from_half: 'full', to_half: 'full' } as const;

	it('names the half taken', () => {
		const one = { ...span, from_date: '2026-03-02', to_date: '2026-03-02' };
		expect(period({ ...one, to_half: 'first_half' })).toContain('(morning)');
		expect(period({ ...one, from_half: 'second_half' })).toContain('(afternoon)');
		expect(period({ ...one, to_date: '2026-03-04' })).toContain(' – ');
	});

	it('lets a requester withdraw, and only an approver cancel another member’s leave', () => {
		const now = new Date('2026-03-01T06:00:00Z');
		const r = { membership_id: 'a', state: 'pending', from_date: '2026-03-02' } as const;
		expect(cancellable(r, 'a', false, now)).toBe('own');
		expect(cancellable(r, 'b', true, now)).toBeNull();
		const approved = { ...r, state: 'approved' } as const;
		expect(cancellable(approved, 'a', true, now)).toBe('own');
		expect(cancellable({ ...approved, from_date: '2026-03-01' }, 'a', true, now)).toBeNull();
		expect(cancellable(approved, 'b', true, now)).toBe('other');
		expect(cancellable(approved, 'b', false, now)).toBeNull();
	});

	it('leaves a blank reason out', () => {
		const form = {
			...span,
			leave_type_id: 't',
			from_date: '2026-03-02',
			to_date: '2026-03-02',
			reason: '  '
		};
		expect(applyBody(form).reason).toBeUndefined();
		expect(applyFormSchema.safeParse({ ...form, to_date: '2026-03-01' }).success).toBe(false);
	});

	it('takes a signed half-day adjustment but not zero', () => {
		const ok = (days: string) =>
			adjustFormSchema.safeParse({ leave_type_id: 't', days, reason: 'x' }).success;
		expect([ok('-1.5'), ok('2'), ok('0'), ok('0.25'), ok('400')]).toEqual([
			true,
			true,
			false,
			false,
			false
		]);
	});
});
