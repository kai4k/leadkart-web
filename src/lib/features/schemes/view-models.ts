import { formatDate } from '#lib/utils/format.ts';
import type { SchemeForm, SchemeRow, SchemeStatus, UpdateSchemeRequest } from './schemas';

export const SCHEME_STATUS: Record<
	SchemeStatus,
	{ label: string; variant: 'success' | 'info' | 'warning' | 'neutral' }
> = {
	active: { label: 'Active', variant: 'success' },
	upcoming: { label: 'Upcoming', variant: 'info' },
	expired: { label: 'Expired', variant: 'warning' },
	inactive: { label: 'Inactive', variant: 'neutral' }
};

export const isSchemeStatus = (v: string | undefined): v is SchemeStatus =>
	v !== undefined && v in SCHEME_STATUS;

export const offerText = (s: { buy_quantity: number; free_quantity: number }): string =>
	`Buy ${s.buy_quantity}, get ${s.free_quantity} free`;

export const periodText = (s: Pick<SchemeRow, 'valid_from' | 'valid_to'>): string =>
	s.valid_to
		? `${formatDate(s.valid_from)} to ${formatDate(s.valid_to)}`
		: `From ${formatDate(s.valid_from)}`;

export const audienceText = (s: Pick<SchemeRow, 'applies_to' | 'customer_count'>): string =>
	s.applies_to === 'all'
		? 'All customers'
		: `${s.customer_count} ${s.customer_count === 1 ? 'customer' : 'customers'}`;

/** The edit: Go fixes the product, quantities and start date after create. An empty `valid_to` removes the end. */
export const toUpdateRequest = (v: SchemeForm, expected_version: number): UpdateSchemeRequest => ({
	name: v.name,
	valid_to: v.valid_to ?? '',
	applies_to: v.applies_to,
	...(v.applies_to === 'customers' && { customer_lead_ids: v.customers.map((c) => c.lead_id) }),
	expected_version
});
