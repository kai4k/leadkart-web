/**
 * The invoices list's config (`ListConfig`, W3 lists plan 6): Go's `orders.invoices` list (BFF 5bs). Go's `URLValues`
 * for it are exactly `status`, `issued_from`, `issued_to` and `customer_lead_id` — the owner and the team are not
 * filters of it, so the list has NO page filters and no member fields. The search box routes by shape (see
 * `invoice-filters.ts`), never by a URL key of its own.
 */
import { filterAccept, type FilterBarField } from '#lib/components/data/index.ts';
import type { ListConfig } from '#lib/components/data/list-config.ts';
import type { UrlFiltersSchema } from '#lib/hooks/index.ts';
import { DAY_PRESETS } from '#lib/utils/period-presets.ts';
import { INVOICE_SORT, type InvoiceUrlFilters } from './invoice-filters';
import { INVOICE_STATUS_OPTIONS } from './view-models';

export const INVOICE_FILTER_FIELDS: FilterBarField[] = [
	{ key: 'status', label: 'Status', type: 'select', options: [...INVOICE_STATUS_OPTIONS] },
	{ key: 'issued', label: 'Issued', type: 'date-range', presets: DAY_PRESETS }
];

export const INVOICE_URL_FILTERS: UrlFiltersSchema<InvoiceUrlFilters> = {
	status: { type: 'string', label: 'Status' },
	issued_from: { type: 'string', label: 'Issued from' },
	issued_to: { type: 'string', label: 'Issued to' }
};

export const INVOICES_LIST: ListConfig<InvoiceUrlFilters> = {
	// Go's list registry key (`x-list-key`)
	key: 'orders.invoices',
	fields: INVOICE_FILTER_FIELDS,
	url: INVOICE_URL_FILTERS,
	accept: filterAccept(INVOICE_FILTER_FIELDS),
	saved: { url: ['status', 'issued_from', 'issued_to'] },
	sort: INVOICE_SORT
};
