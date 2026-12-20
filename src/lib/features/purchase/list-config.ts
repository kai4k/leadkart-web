/**
 * The Supplier payments list's config (`ListConfig`, W3 lists spec §5): Go's `purchase.supplier_payments` list (ADR 0089).
 * Its sorts, filters (what is left of the money, how it was paid, the day it was paid, the supplier) and search are Go's,
 * said back to it as query parameters; the sort Go applied is read back from the first page. The supplier choices are the
 * company's suppliers, read once the bar is opened, so the field is built by `supplierPaymentFields`.
 */
import { filterAccept, type FilterBarField } from '#lib/components/data/index.ts';
import type { ListConfig, ListSortSpec } from '#lib/components/data/list-config.ts';
import type { UrlFiltersSchema } from '#lib/hooks/index.ts';
import { paymentMethodLabel } from '#lib/utils/payment-method.ts';
import { serverSearchText } from '#lib/utils/search-text.ts';
import { isUuid } from '#lib/utils/uuid.ts';
import { DAY_PRESETS } from '#lib/utils/period-presets.ts';
import type { PaymentsParams } from './schemas';

/** What the URL holds for the Supplier payments list (the dates are `paid_from` and `paid_to`). */
export type PaymentUrlFilters = {
	status?: string[];
	method?: string[];
	paid_from?: string;
	paid_to?: string;
	supplier_id?: string;
};

const PAYMENT_SORT: ListSortSpec = {
	options: [
		{ value: 'date:desc', label: 'Paid last first' },
		{ value: 'date:asc', label: 'Paid first first' },
		{ value: 'amount:desc', label: 'Largest first' },
		{ value: 'amount:asc', label: 'Smallest first' }
	]
};

const STATUSES = [
	{ value: 'unapplied', label: 'All on account' },
	{ value: 'partly_applied', label: 'Partly applied' },
	{ value: 'applied', label: 'Applied' },
	{ value: 'cancelled', label: 'Cancelled' }
];

/** The ways a company pays a supplier (Go's `method`). */
const METHODS = ['neft', 'rtgs', 'upi', 'cheque', 'cash'] as const;

/** The filter bar of the list; `suppliers` are the company's, empty until they are read. */
export const supplierPaymentFields = (
	suppliers: ReadonlyArray<{ id: string; name: string }> = []
): FilterBarField[] => [
	{ key: 'status', label: 'Status', type: 'multi-select', options: STATUSES },
	{
		key: 'method',
		label: 'Method',
		type: 'multi-select',
		options: METHODS.map((m) => ({ value: m, label: paymentMethodLabel(m) }))
	},
	{ key: 'paid', label: 'Paid', type: 'date-range', presets: DAY_PRESETS },
	{
		key: 'supplier_id',
		label: 'Supplier',
		type: 'select',
		options: suppliers.map((s) => ({ value: s.id, label: s.name }))
	}
];

const URL_FILTERS: UrlFiltersSchema<PaymentUrlFilters> = {
	status: { type: 'string[]', label: 'Status' },
	method: { type: 'string[]', label: 'Method' },
	paid_from: { type: 'string', label: 'Paid from' },
	paid_to: { type: 'string', label: 'Paid to' },
	supplier_id: { type: 'string', label: 'Supplier' }
};

export const SUPPLIER_PAYMENTS_LIST: ListConfig<PaymentUrlFilters> = {
	// Go's list registry key (`x-list-key`)
	key: 'purchase.supplier_payments',
	fields: supplierPaymentFields(),
	url: URL_FILTERS,
	accept: { ...filterAccept(supplierPaymentFields()), supplier_id: isUuid },
	saved: { url: ['status', 'method', 'paid_from', 'paid_to', 'supplier_id'] },
	sort: PAYMENT_SORT
};

/** The query of the list: the bar's filters, the search once it is long enough, and the sort. A filter not set is not sent. */
export const paymentListParams = (
	filters: PaymentUrlFilters,
	search: string,
	sort: string
): PaymentsParams => ({
	sort,
	status: filters.status,
	method: filters.method,
	paid_from: filters.paid_from,
	paid_to: filters.paid_to,
	supplier_id: filters.supplier_id,
	q: serverSearchText(search)
});
