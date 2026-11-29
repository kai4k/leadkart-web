/**
 * Boundary-validation tests for the tenant feature Zod schemas.
 *
 * The fixtures here mirror the leadkart-go `TenantDto` JSON encoding
 * (snake_case + RFC 3339 timestamps). If the backend renames a field
 * or shifts a type, parse fails here — which is the whole point of
 * gateway-boundary validation per Stripe SDK / tRPC canon.
 */
import { describe, expect, it } from 'vitest';
import { fakeTenant } from '../../../support/fake/vitest.ts';
import {
	tenantSchema,
	updateTenantAdminContactSchema,
	updateTenantDisplayPreferencesSchema,
	updateTenantProfileSchema,
	updateTenantSettingsSchema,
	updateTenantStatutorySchema
} from '#lib/features/tenant/schemas.ts';

const TENANT_ID = '00000000-0000-4000-8000-000000000001';
// every optional field is present; the test names only what it reads back
const fullTenant = () =>
	fakeTenant({
		id: TENANT_ID,
		status: 'active',
		password_policy: { min_length: 12 },
		admin_address: { pincode: '400076' },
		locale: 'en-IN'
	});

describe('tenantSchema', () => {
	it('parses a fully-populated tenant response', () => {
		const parsed = tenantSchema.parse(fullTenant());
		expect(parsed.id).toBe(TENANT_ID);
		expect(parsed.password_policy.min_length).toBe(12);
		expect(parsed.admin_address.pincode).toBe('400076');
		expect(parsed.locale).toBe('en-IN');
	});

	it('parses a freshly-onboarded tenant with empty optional fields omitted', () => {
		const minimal = fakeTenant({ status: 'pending' }, { include: [] });
		const parsed = tenantSchema.parse(minimal);
		expect(parsed.gst_number).toBeUndefined();
		expect(parsed.activated_at).toBeUndefined();
		expect(parsed.admin_address.city).toBeUndefined();
	});

	it('rejects a response missing admin_address', () => {
		const bad: Record<string, unknown> = { ...fullTenant() };
		delete bad.admin_address;
		const result = tenantSchema.safeParse(bad);
		expect(result.success).toBe(false);
	});

	it('rejects a response with non-numeric password_policy.min_length', () => {
		const bad = {
			...fullTenant(),
			password_policy: { ...fullTenant().password_policy, min_length: 'twelve' }
		};
		const result = tenantSchema.safeParse(bad);
		expect(result.success).toBe(false);
	});
});

describe('update-request schemas', () => {
	it('updateTenantProfileSchema requires non-empty legal_name and display_name', () => {
		expect(updateTenantProfileSchema.safeParse({ legal_name: '', display_name: '' }).success).toBe(
			false
		);
		expect(
			updateTenantProfileSchema.safeParse({ legal_name: 'A', display_name: 'B' }).success
		).toBe(true);
	});

	it('updateTenantStatutorySchema accepts empty strings (clears the field server-side)', () => {
		const result = updateTenantStatutorySchema.safeParse({
			gst_number: '',
			pan_number: '',
			drug_licence_number: ''
		});
		expect(result.success).toBe(true);
	});

	it('updateTenantAdminContactSchema requires the address object even when empty', () => {
		expect(updateTenantAdminContactSchema.safeParse({ phone: '' }).success).toBe(false);
		expect(updateTenantAdminContactSchema.safeParse({ phone: '+91999', address: {} }).success).toBe(
			true
		);
	});

	it('updateTenantSettingsSchema validates the password_policy slice', () => {
		expect(
			updateTenantSettingsSchema.safeParse({
				password_policy: {
					min_length: 8,
					require_uppercase: false,
					require_lowercase: true,
					require_digit: true,
					require_symbol: false,
					max_failed_attempts: 5,
					lockout_minutes: 15
				}
			}).success
		).toBe(true);
		expect(
			updateTenantSettingsSchema.safeParse({
				password_policy: { min_length: -1 } // missing booleans + negative length
			}).success
		).toBe(false);
	});

	it('updateTenantDisplayPreferencesSchema accepts the v0.3 IST-INR defaults', () => {
		const result = updateTenantDisplayPreferencesSchema.safeParse({
			locale: 'en-IN',
			time_zone: 'Asia/Kolkata',
			date_format: 'dd-MM-yyyy',
			currency: 'INR'
		});
		expect(result.success).toBe(true);
	});
});

describe('tenantSchema status (Go domain values)', () => {
	it.each(['pending', 'active', 'suspended'])('accepts %s', (status) => {
		expect(tenantSchema.safeParse({ ...fullTenant(), status }).success).toBe(true);
	});

	it.each(['marked_for_deletion', 'hard_deleted', 'pending_deletion', 'deleted'])(
		'rejects the retired value %s',
		(status) => {
			expect(tenantSchema.safeParse({ ...fullTenant(), status }).success).toBe(false);
		}
	);
});
