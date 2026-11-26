import { describe, expect, it, vi } from 'vitest';
import { withFreshMock } from '../../e2e/helpers/isolation.ts';
import { validateFixture } from '../../e2e/helpers/contract.ts';

describe('withFreshMock: a test never sees the previous test’s fixtures, and leaves none behind', () => {
	it('resets before the test runs and again after it', async () => {
		const order: string[] = [];
		const reset = vi.fn(() => Promise.resolve(void order.push('reset')));
		await withFreshMock(() => Promise.resolve(void order.push('test')), reset);
		expect(order).toEqual(['reset', 'test', 'reset']);
	});

	it('resets after a failing test too, and the failure still surfaces', async () => {
		const reset = vi.fn(() => Promise.resolve());
		await expect(withFreshMock(() => Promise.reject(new Error('boom')), reset)).rejects.toThrow(
			'boom'
		);
		expect(reset).toHaveBeenCalledTimes(2);
	});
});

describe('the saved look answers 403 while a password change is pending or under impersonation (Go documents both)', () => {
	const body = { error: 'password_change_required' };
	const path = '/api/v1/auth/me/preferences';
	it.each(['GET', 'PUT'] as const)('%s %s 403 is a fixture Go can send', (method) => {
		expect(validateFixture({ method, path, status: 403, body })).toBeNull();
	});
	it('an undocumented status is still refused (the contract check is not loosened)', () => {
		expect(validateFixture({ method: 'GET', path, status: 409, body })).toContain(
			'does not document a 409'
		);
	});
});
