/**
 * Unit tests for operator/tenants view-models.
 *
 * All functions are pure (no async, no side effects) so tests run
 * without a browser environment or store setup.
 */
import { describe, expect, it } from 'vitest';
import { canSuspend, canActivate } from '#lib/features/operator/tenants/view-models.ts';
import type { TenantDto } from '#lib/features/operator/tenants/types.ts';
import { fakeTenant } from '../../../../support/fake/vitest.ts';

// ---------------------------------------------------------------------------
// Fixture factory — only fields consumed by view-models needed
// ---------------------------------------------------------------------------

function makeTenant(status: TenantDto['status']): TenantDto {
	// the short id ('tid-001') is what the assertions read: not held to Go's UUIDs
	return fakeTenant(
		{ id: 'tid-001', slug: 'acme', legal_name: 'Acme Ltd', display_name: 'Acme', status },
		{ lenient: true, include: [] }
	);
}

// ---------------------------------------------------------------------------
// canSuspend
// ---------------------------------------------------------------------------

describe('canSuspend', () => {
	it('true when status is active', () => {
		expect(canSuspend(makeTenant('active'))).toBe(true);
	});

	it('false when status is suspended', () => {
		expect(canSuspend(makeTenant('suspended'))).toBe(false);
	});

	it('false when status is pending', () => {
		expect(canSuspend(makeTenant('pending'))).toBe(false);
	});
});

// ---------------------------------------------------------------------------
// canActivate
// ---------------------------------------------------------------------------

describe('canActivate', () => {
	it('true when status is suspended', () => {
		expect(canActivate(makeTenant('suspended'))).toBe(true);
	});

	it('false when status is active', () => {
		expect(canActivate(makeTenant('active'))).toBe(false);
	});

	it('false when status is pending', () => {
		expect(canActivate(makeTenant('pending'))).toBe(false);
	});
});
