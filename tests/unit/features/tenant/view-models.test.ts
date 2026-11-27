/**
 * Pure-function tests for the tenant view-models. No mocks, no async,
 * no fixtures with side-effects — view-models are deterministic
 * Tenant-DTO → display-shape transforms, so each input/output pair is
 * a small input table.
 */
import { describe, expect, it } from 'vitest';
import {
	formattedAddressLines,
	formattedPhone,
	formattedPincode,
	isPlatformTenant,
	rebaseSection,
	tenantDisplayName,
	tenantSectionValues,
	tenantStatus
} from '#lib/features/tenant/view-models.ts';
import type { Tenant } from '#lib/features/tenant/types.ts';

const BASE_TENANT: Tenant = {
	id: 'tid-1',
	version: 0,
	slug: 'acme',
	legal_name: 'Acme Pharma Pvt Ltd',
	display_name: 'Acme',
	status: 'active',
	created_at: '2026-01-15T10:30:00Z',
	admin_address: {},
	password_policy: {
		min_length: 12,
		require_uppercase: true,
		require_lowercase: true,
		require_digit: true,
		require_symbol: false,
		max_failed_attempts: 5,
		lockout_minutes: 15
	}
};

describe("isPlatformTenant (no impersonation / lifecycle actions on LeadKart's own tenant)", () => {
	it('is true only for the slug `platform`', () => {
		expect(isPlatformTenant({ slug: 'platform' })).toBe(true);
		expect(isPlatformTenant({ slug: 'acme' })).toBe(false);
		expect(isPlatformTenant({ slug: 'platform-2' })).toBe(false);
		expect(isPlatformTenant({ slug: 'Platform' })).toBe(false);
	});
});

describe('tenantDisplayName', () => {
	it('prefers display_name when present', () => {
		expect(tenantDisplayName(BASE_TENANT)).toBe('Acme');
	});

	it('falls back to legal_name when display_name is empty', () => {
		expect(tenantDisplayName({ ...BASE_TENANT, display_name: '' })).toBe('Acme Pharma Pvt Ltd');
	});

	it('treats whitespace-only display_name as empty', () => {
		expect(tenantDisplayName({ ...BASE_TENANT, display_name: '   ' })).toBe('Acme Pharma Pvt Ltd');
	});
});

describe('tenantStatus (the one tenant-status map, keyed by the Go enum)', () => {
	it.each([
		['pending', 'Pending', 'info'],
		['active', 'Active', 'success'],
		['suspended', 'Suspended', 'warning']
	] as const)('%s -> %s (%s)', (status, label, variant) => {
		expect(tenantStatus(status)).toEqual({ label, variant });
	});

	it('an unknown value renders raw in a neutral badge', () => {
		expect(tenantStatus('quarantined' as never)).toEqual({
			label: 'quarantined',
			variant: 'neutral'
		});
	});
});

describe('formattedPhone', () => {
	it('formats 10-digit Indian numbers with +91 prefix', () => {
		expect(formattedPhone('9999900000')).toBe('+91 99999 00000');
	});

	it('reformats +919999900000 cleanly', () => {
		expect(formattedPhone('+919999900000')).toBe('+91 99999 00000');
	});

	it('is idempotent on already-formatted input', () => {
		expect(formattedPhone('+91 99999 00000')).toBe('+91 99999 00000');
	});

	it('passes through non-Indian numbers verbatim', () => {
		expect(formattedPhone('+1 555-1234')).toBe('+1 555-1234');
	});

	it('returns empty string for undefined or whitespace', () => {
		expect(formattedPhone(undefined)).toBe('');
		expect(formattedPhone('  ')).toBe('');
	});
});

describe('formattedPincode', () => {
	it('formats valid 6-digit pincodes with a space after the third digit', () => {
		expect(formattedPincode('400076')).toBe('400 076');
		expect(formattedPincode('110001')).toBe('110 001');
	});

	it('passes through non-6-digit values verbatim', () => {
		expect(formattedPincode('10001')).toBe('10001');
		expect(formattedPincode('SW1A 1AA')).toBe('SW1A 1AA');
	});

	it('returns empty string for undefined / whitespace', () => {
		expect(formattedPincode(undefined)).toBe('');
		expect(formattedPincode('   ')).toBe('');
	});
});

describe('formattedAddressLines', () => {
	it('produces three lines for a complete address', () => {
		expect(
			formattedAddressLines({
				street: '12 Pharma Park',
				city: 'Mumbai',
				district: 'Mumbai Suburban',
				state: 'Maharashtra',
				state_code: '27',
				pincode: '400076'
			})
		).toEqual(['12 Pharma Park', 'Mumbai, Mumbai Suburban', 'Maharashtra — 400 076']);
	});

	it('drops empty pieces without leaving blank lines', () => {
		expect(
			formattedAddressLines({
				street: '12 Pharma Park',
				city: 'Mumbai',
				pincode: '400076'
			})
		).toEqual(['12 Pharma Park', 'Mumbai', '400 076']);
	});

	it('returns empty array for an empty / undefined address', () => {
		expect(formattedAddressLines(undefined)).toEqual([]);
		expect(formattedAddressLines({})).toEqual([]);
	});
});

describe('tenantSectionValues (what a section form shows, as the body its action sends)', () => {
	it('profile and statutory, blanks as empty text', () => {
		expect(tenantSectionValues('profile', BASE_TENANT)).toEqual({
			legal_name: 'Acme Pharma Pvt Ltd',
			display_name: 'Acme'
		});
		expect(
			tenantSectionValues('statutory', { ...BASE_TENANT, gst_number: '27AAAPL1234C1Z1' })
		).toEqual({ gst_number: '27AAAPL1234C1Z1', pan_number: '', drug_licence_number: '' });
	});
	it('the admin contact nests its address', () => {
		expect(
			tenantSectionValues('admin-contact', {
				...BASE_TENANT,
				admin_phone: '+919999900000',
				admin_address: { city: 'Pune' }
			})
		).toEqual({
			phone: '+919999900000',
			address: { street: '', city: 'Pune', district: '', state: '', state_code: '', pincode: '' }
		});
	});
	it('display preferences fall back to the defaults the form shows', () => {
		expect(tenantSectionValues('display-preferences', BASE_TENANT)).toEqual({
			locale: 'en-IN',
			time_zone: 'Asia/Kolkata',
			date_format: 'dd-MM-yyyy',
			currency: 'INR'
		});
	});
	it('the security section is the password policy', () => {
		expect(tenantSectionValues('settings', BASE_TENANT)).toEqual({
			password_policy: BASE_TENANT.password_policy
		});
	});
});

describe('rebaseSection (409 tenant_version_conflict: keep only what the person changed)', () => {
	// Admin A opened Profile at v3; admin B changed the legal name (v4); A changed only the display name.
	const loaded = { legal_name: 'Acme Pharma', display_name: 'Acme' };
	const typed = { legal_name: 'Acme Pharma', display_name: 'Acme Labs' };
	const current = { legal_name: 'Acme Pharma Pvt Ltd', display_name: 'Acme' };

	it("keeps the person's edits and takes everything else from the company as it is now", () => {
		const r = rebaseSection(loaded, typed, current);
		expect(r.values).toEqual({ legal_name: 'Acme Pharma Pvt Ltd', display_name: 'Acme Labs' });
		expect(r.edited).toEqual(['display_name']);
		expect(r.changedElsewhere).toEqual(['legal_name']);
		expect(r.bothChanged).toEqual([]);
	});

	it('names a field both changed: the person keeps theirs, and is told', () => {
		const r = rebaseSection(loaded, typed, { ...current, display_name: 'Acme Health' });
		expect(r.values.display_name).toBe('Acme Labs');
		expect(r.bothChanged).toEqual(['display_name']);
		expect(r.changedElsewhere).toEqual(['legal_name']);
	});

	it('reaches nested fields (the address, the password policy)', () => {
		const r = rebaseSection(
			{ phone: '1', address: { city: 'Pune', pincode: '411001' } },
			{ phone: '1', address: { city: 'Pune', pincode: '411045' } },
			{ phone: '2', address: { city: 'Mumbai', pincode: '411001' } }
		);
		expect(r.values).toEqual({ phone: '2', address: { city: 'Mumbai', pincode: '411045' } });
		expect(r.edited).toEqual(['address.pincode']);
		expect(r.changedElsewhere).toEqual(['phone', 'address.city']);
	});
});
