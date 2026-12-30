import { describe, expect, it, vi } from 'vitest';
import { checkApplications, MAX_APPLICATIONS } from '#lib/utils/oldest-bill-first.ts';

const issues = (amount: number, parts: number[]) => {
	const addIssue = vi.fn();
	checkApplications(
		{ amount_rupees: amount, applications: parts.map((amount_rupees) => ({ amount_rupees })) },
		{ addIssue }
	);
	return addIssue.mock.calls.map(([issue]) => issue.message);
};

describe('checkApplications', () => {
	it('accepts a split that adds up exactly in paise', () => {
		expect(issues(0.3, [0.1, 0.2])).toEqual([]);
	});

	it('refuses more than the amount', () => {
		expect(issues(100, [60, 40.01])).toEqual(['purchase.errors.beyondAmount']);
	});

	it('refuses too many bills, counting only those given money', () => {
		const full = Array<number>(MAX_APPLICATIONS).fill(1);
		expect(issues(1000, [...full, 0])).toEqual([]);
		expect(issues(1000, [...full, 1])).toEqual(['purchase.errors.tooManyBills']);
	});
});
