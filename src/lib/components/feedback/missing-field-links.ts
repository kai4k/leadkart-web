/**
 * Where a record with a missing field is filled: a medicine, a customer (its lead), a supplier, or the company profile's
 * section that holds the field. The way a refusal note (`MissingFieldNote`) and "Complete your data" lead there.
 */
import type { ResolvedPathname } from '$app/types';
import { resolve } from '$app/paths';
import type { MissingField } from '#lib/api/api-errors.ts';
import type { GapKind } from './missing-field-words.ts';
import { canSee, NAV_ROUTES, visibleApps, type AppKey, type Caps } from '#lib/config/nav.ts';

/** Where each kind of record is filled: its app (a batch from its medicine), or the company profile. */
export type FillPlace = AppKey | 'company';
export const KIND_PLACE: Readonly<Record<GapKind, FillPlace>> = {
	product: 'stock',
	batch: 'stock',
	supplier: 'purchase',
	customer: 'leads',
	company: 'company',
	// an opening bill is filled where it is collected or paid (lane OA, BFF 5ab)
	opening_receivable: 'payments',
	opening_payable: 'purchase'
};

/** The caller may open that place: the app is theirs, or (the company profile) its settings route is. */
export const mayOpen = (place: FillPlace, caps: Caps, inTenantContext: boolean): boolean =>
	place === 'company'
		? canSee(caps, NAV_ROUTES.tenantSettings, inTenantContext)
		: visibleApps(caps, inTenantContext).some((a) => a.key === place);

/** The company profile's section that holds each of its fields. */
const COMPANY_SECTION: Readonly<Record<string, () => ResolvedPathname>> = {
	gstin: () => resolve('/(app)/settings/tenant/statutory'),
	pan: () => resolve('/(app)/settings/tenant/statutory'),
	drug_licence: () => resolve('/(app)/settings/tenant/licences'),
	state: () => resolve('/(app)/settings/tenant/contact'),
	phone: () => resolve('/(app)/settings/tenant/contact'),
	address: () => resolve('/(app)/settings/tenant/contact')
};

export const companyHref = (field: string): ResolvedPathname =>
	COMPANY_SECTION[field]?.() ?? resolve('/(app)/settings/tenant/profile');

/**
 * Stock's medicines that miss a field (Go `GET /inventory/products?missing=`): a medicine's own field, or
 * `batch.<field>` for the medicines with a batch that misses it (a batch is filled from its medicine's batches).
 */
export const medicinesMissingHref = (missing: string): ResolvedPathname =>
	`${resolve('/(app)/inventory/[view=stockview]/[[id=uuid]]', { view: 'medicines' })}?${new URLSearchParams({ missing })}` as ResolvedPathname;

/**
 * The record a `missing_field` refusal names, where it is filled: a medicine, a customer (its lead), a supplier, the
 * company profile's section. A batch has no page of its own (it is filled from its medicine's batches, and the refusal
 * names no medicine): the medicines with a batch that misses the field.
 */
export function recordHref(m: MissingField): ResolvedPathname | undefined {
	switch (m.kind) {
		case 'product':
			return resolve('/(app)/inventory/[id=uuid]', { id: m.record_id });
		case 'customer':
			return resolve('/(app)/leads/[id=uuid]', { id: m.record_id });
		case 'supplier':
			return resolve('/(app)/purchase/suppliers/[[id=uuid]]', { id: m.record_id });
		case 'company':
			return companyHref(m.field);
		case 'batch':
			return medicinesMissingHref(`batch.${m.field}`);
		default:
			return undefined;
	}
}
