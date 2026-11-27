/**
 * Tenant view-models — pure functions transforming `Tenant` DTOs into
 * render-ready shapes. The ViewModel layer of the Gateway → Service →
 * ViewModel → Component flow.
 *
 * Strict purity: NO async, NO side effects, NO DOM, NO i18n calls.
 * Components own localization via $_('tenant.status.active') etc;
 * view-models return raw English labels + structural Badge variants
 * components map to their own primitive APIs.
 *
 * Why this layer exists: keeps display normalisation (formatting a
 * pincode, deciding which Badge variant a status maps to, computing
 * the title from display_name||legal_name) OUT of components — so the
 * same logic re-used across Settings page header + Topbar tenant chip
 * + future Tenant List rows stays consistent without duplication.
 */

import type { TenantSectionId } from '#lib/config/tenant-sections.ts';
import { defineStatusMap } from '#lib/utils/status.ts';
import type {
	AdminAddress,
	Tenant,
	TenantStatus,
	UpdateTenantAdminContactRequest,
	UpdateTenantDisplayPreferencesRequest,
	UpdateTenantProfileRequest,
	UpdateTenantSettingsRequest,
	UpdateTenantStatutoryRequest
} from './types';

/**
 * LeadKart's own tenant (slug `platform`). Go refuses an impersonation session into it
 * (422 `impersonation_invalid`) and its lifecycle is immutable, so screens hide those actions.
 */
export function isPlatformTenant(tenant: { slug: string }): boolean {
	return tenant.slug === 'platform';
}

/**
 * Page-header / topbar title for a tenant. Prefers the friendly
 * display_name; falls back to legal_name when display is empty.
 * legal_name is always non-empty on the server side, so the fallback
 * is guaranteed to produce a value.
 */
export function tenantDisplayName(tenant: Tenant): string {
	const display = tenant.display_name?.trim();
	return display && display.length > 0 ? display : tenant.legal_name;
}

/**
 * The one tenant-status map (label + Badge variant), keyed by Go's generated enum
 * (`pending | active | suspended`). Used by the tenant settings
 * header, the operator tenants list and the operator scope profile.
 */
export const tenantStatus = defineStatusMap<TenantStatus>({
	pending: { label: 'Pending', variant: 'info' },
	active: { label: 'Active', variant: 'success' },
	suspended: { label: 'Suspended', variant: 'warning' }
});

/**
 * Formats an Indian phone number as `+91 99999 00000` for read-only
 * summary display. Forms keep the raw bind:value — formatting is
 * display-only.
 *
 * Inputs the form may produce:
 *   "+919999900000"  → "+91 99999 00000"
 *   "9999900000"     → "+91 99999 00000"
 *   "+91 99999 00000" → "+91 99999 00000"  (already-formatted is idempotent)
 *   ""               → ""
 *   "+1 555-1234"    → "+1 555-1234" (preserve as-is for non-IN numbers)
 */
export function formattedPhone(phone: string | undefined): string {
	const trimmed = phone?.trim() ?? '';
	if (trimmed.length === 0) return '';
	const digitsOnly = trimmed.replace(/\D/g, '');
	const isIndian =
		(trimmed.startsWith('+91') && digitsOnly.length === 12) ||
		(!trimmed.startsWith('+') && digitsOnly.length === 10);
	if (!isIndian) return trimmed;
	const tail = digitsOnly.slice(-10);
	return `+91 ${tail.slice(0, 5)} ${tail.slice(5)}`;
}

/**
 * Formats a 6-digit Indian pincode as "400 076". Non-6-digit inputs
 * pass through verbatim — international addresses (when LeadKart
 * expands beyond IN) keep their native format.
 */
export function formattedPincode(pincode: string | undefined): string {
	const value = pincode?.trim() ?? '';
	if (!/^\d{6}$/.test(value)) return value;
	return `${value.slice(0, 3)} ${value.slice(3)}`;
}

/**
 * Compresses an `AdminAddress` into the lines a postal-style summary
 * card would render. Empty fields are dropped (no blank lines), so
 * tenants who haven't onboarded their full address still get a clean
 * compact display rather than a column of em-dashes.
 *
 * Line shape (skipping any line whose pieces are all empty):
 *   1. street
 *   2. city, district
 *   3. state — pincode
 */
export function formattedAddressLines(address: AdminAddress | undefined): string[] {
	if (!address) return [];
	const lines: string[] = [];
	const street = address.street?.trim();
	if (street) lines.push(street);

	const cityDistrict = [address.city?.trim(), address.district?.trim()].filter(
		(s): s is string => s != null && s.length > 0
	);
	if (cityDistrict.length > 0) lines.push(cityDistrict.join(', '));

	const pinned = formattedPincode(address.pincode);
	const stateAndPin = [address.state?.trim(), pinned].filter(
		(s): s is string => s != null && s.length > 0
	);
	if (stateAndPin.length > 0) lines.push(stateAndPin.join(' — '));

	return lines;
}

/** The body each tenant section's form sends (`TenantSectionBodies` of the server gateway, for the browser). */
export interface TenantSectionValues {
	profile: Required<UpdateTenantProfileRequest>;
	statutory: Required<UpdateTenantStatutoryRequest>;
	'admin-contact': Required<UpdateTenantAdminContactRequest>;
	settings: UpdateTenantSettingsRequest;
	'display-preferences': Required<UpdateTenantDisplayPreferencesRequest>;
}

const text = (v: string | undefined): string => v ?? '';

const SECTION_VALUES: { [S in TenantSectionId]: (t: Tenant) => TenantSectionValues[S] } = {
	profile: (t) => ({ legal_name: t.legal_name, display_name: t.display_name }),
	statutory: (t) => ({
		gst_number: text(t.gst_number),
		pan_number: text(t.pan_number),
		drug_licence_number: text(t.drug_licence_number)
	}),
	'admin-contact': (t) => ({
		phone: text(t.admin_phone),
		address: {
			street: text(t.admin_address.street),
			city: text(t.admin_address.city),
			district: text(t.admin_address.district),
			state: text(t.admin_address.state),
			state_code: text(t.admin_address.state_code),
			pincode: text(t.admin_address.pincode)
		}
	}),
	settings: (t) => ({ password_policy: t.password_policy }),
	// the defaults the form shows for a company that never chose (India first)
	'display-preferences': (t) => ({
		locale: t.locale ?? 'en-IN',
		time_zone: t.time_zone ?? 'Asia/Kolkata',
		date_format: t.date_format ?? 'dd-MM-yyyy',
		currency: t.currency ?? 'INR'
	})
};

/**
 * What a section's form shows for this company, as the body its action sends: the ONE mapping the five forms read
 * their fields from and post back as the values they were loaded with (the base of a 409 rebase).
 */
export function tenantSectionValues<S extends TenantSectionId>(
	section: S,
	tenant: Tenant
): TenantSectionValues[S] {
	return SECTION_VALUES[section](tenant);
}

type Leaves = Map<string, unknown>;
const isRecord = (v: unknown): v is Record<string, unknown> =>
	typeof v === 'object' && v !== null && !Array.isArray(v);
function leavesOf(value: unknown, prefix = '', out: Leaves = new Map()): Leaves {
	if (!isRecord(value)) {
		out.set(prefix, value);
		return out;
	}
	for (const [key, v] of Object.entries(value)) leavesOf(v, prefix ? `${prefix}.${key}` : key, out);
	return out;
}
function setLeaf(target: Record<string, unknown>, path: string, value: unknown): void {
	const parts = path.split('.');
	const last = parts.pop() ?? path;
	let at = target;
	for (const part of parts) {
		if (!isRecord(at[part])) at[part] = {};
		at = at[part] as Record<string, unknown>;
	}
	at[last] = value;
}

export interface SectionRebase<T> {
	/** What the form shows next: the person's edits over the company as it is now. */
	values: T;
	/** The fields (dotted) the person changed from what the form loaded. */
	edited: string[];
	/** The fields someone else changed, that the person did not: now showing their value. */
	changedElsewhere: string[];
	/** The fields both changed: the person's value is kept, and they are told. */
	bothChanged: string[];
}

/**
 * A full-replace save met another admin's save (409): keep only what the person changed from what the form loaded,
 * and take every other field from the company as it is now, so a second save cannot silently revert the other
 * admin's fields. Fields compare by value, nested ones by their dotted path.
 */
export function rebaseSection<T extends object>(loaded: T, typed: T, current: T): SectionRebase<T> {
	const base = leavesOf(loaded);
	const mine = leavesOf(typed);
	const now = leavesOf(current);
	const values: Record<string, unknown> = {};
	const out: Omit<SectionRebase<T>, 'values'> = {
		edited: [],
		changedElsewhere: [],
		bothChanged: []
	};
	for (const [path, theirs] of now) {
		const edited = mine.has(path) && mine.get(path) !== base.get(path);
		const moved = theirs !== base.get(path);
		setLeaf(values, path, edited ? mine.get(path) : theirs);
		if (edited) out.edited.push(path);
		if (moved && edited && mine.get(path) !== theirs) out.bothChanged.push(path);
		else if (moved && !edited) out.changedElsewhere.push(path);
	}
	return { values: values as T, ...out };
}
