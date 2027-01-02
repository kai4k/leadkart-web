import { formatDate } from '#lib/utils/format.ts';
import type { PriceListRow, PriceListTier } from './schemas';

export const PRICE_LIST_STATUS: Record<
	PriceListRow['display_status'],
	{ label: string; variant: 'success' | 'info' | 'warning' | 'neutral' }
> = {
	active: { label: 'Active', variant: 'success' },
	upcoming: { label: 'Upcoming', variant: 'info' },
	expired: { label: 'Expired', variant: 'warning' },
	draft: { label: 'Draft', variant: 'neutral' },
	withdrawn: { label: 'Withdrawn', variant: 'neutral' }
};

export const PRICE_TIERS: Record<PriceListTier, string> = {
	ptr: 'PTR',
	pts: 'PTS',
	party: 'Party'
};

export const isPriceListTier = (v: string | undefined): v is PriceListTier =>
	v !== undefined && Object.hasOwn(PRICE_TIERS, v);

export const audienceText = (l: Pick<PriceListRow, 'tier' | 'customer_name'>): string =>
	l.tier === 'party' ? (l.customer_name ?? 'One customer') : `${PRICE_TIERS[l.tier]} customers`;

export const periodText = (l: Pick<PriceListRow, 'valid_from' | 'valid_to'>): string =>
	l.valid_to
		? `${formatDate(l.valid_from)} to ${formatDate(l.valid_to)}`
		: `From ${formatDate(l.valid_from)}`;
