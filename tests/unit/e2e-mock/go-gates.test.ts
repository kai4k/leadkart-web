/** The mock's pre-handler gates read the pinned spec's markers. */
import { describe, expect, it } from 'vitest';
import { impersonationRefusal, pathDoorRefusal } from '../../e2e/mock-server/go-gates.mjs';

const TENANT = '00000000-0000-4000-8000-0000000000a1';
const bearer = (claims: object) => ({
	authorization: `Bearer h.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.s`
});
const refusedTo = (method: string, path: string) =>
	impersonationRefusal(method, path, { act: { session_id: 's' } }, new Set())?.status;
const door = (method: string, path: string, headers: object = {}) =>
	pathDoorRefusal(method, path, {
		...bearer({ is_platform: true, tenant_id: 'own' }),
		...headers
	})?.status;

describe('the mock Go API gates', () => {
	it('refuses an impersonation token exactly the operations Go marks', () => {
		expect(refusedTo('GET', '/api/v1/platform/stats')).toBe(403);
		expect(refusedTo('POST', `/api/v1/tenants/${TENANT}/suspend`)).toBe(403);
		expect(refusedTo('GET', `/api/v1/tenants/${TENANT}`)).toBeUndefined();
	});

	it('wants a reason from an operator wherever Go names a company in the path', () => {
		for (const path of [
			`/api/v1/tenants/${TENANT}`,
			`/api/v1/platform/lead-entitlements/${TENANT}`
		]) {
			expect(door('GET', path), path).toBe(400);
			expect(door('GET', path, { 'x-tenant-scope-reason': 'support' }), path).toBeUndefined();
		}
		expect(door('GET', '/api/v1/tenants')).toBeUndefined();
	});
});
