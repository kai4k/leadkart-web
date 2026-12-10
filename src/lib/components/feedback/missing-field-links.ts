/**
 * Where a record with a missing field is filled: a medicine, a customer (its lead), a supplier, or the company profile's
 * section that holds the field. The way a refusal note (`MissingFieldNote`) and "Complete your data" lead there.
 */
import type { ResolvedPathname } from '$app/types';
import { resolve } from '$app/paths';
import type { MissingField } from '#lib/api/errors.ts';

/** The company profile's section that holds each of its fields. */
const COMPANY_SECTION: Readonly<Record<string, () => ResolvedPathname>> = {
	gstin: () => resolve('/(app)/settings/tenant/statutory'),
	pan: () => resolve('/(app)/settings/tenant/statutory'),
	drug_licence: () => resolve('/(app)/settings/tenant/statutory'),
	state: () => resolve('/(app)/settings/tenant/contact'),
	phone: () => resolve('/(app)/settings/tenant/contact'),
	address: () => resolve('/(app)/settings/tenant/contact')
};

export const companyHref = (field: string): ResolvedPathname =>
	COMPANY_SECTION[field]?.() ?? resolve('/(app)/settings/tenant/profile');

/**
 * The record a `missing_field` refusal names, where it is filled: a medicine, a customer (its lead), a supplier, the
 * company profile's section. A batch has no page of its own (it is filled from its medicine's batches): none.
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
		default:
			return undefined;
	}
}
