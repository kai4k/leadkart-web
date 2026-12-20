/** The filter bars of the orders and quotations lists: static config over the enums Go accepts. */
import type { FilterBarField } from '#lib/components/data/index.ts';
import { DAY_PRESETS } from '#lib/utils/period-presets.ts';
import { orderStateSchema, quotationStateSchema } from './schemas';
import { ORDER_STATE_LABEL, QUOTATION_STATE_LABEL } from './view-models';

/** What the URL holds for either list (every value a string; the date range is `placed_from` and `placed_to`). */
export type RecordUrlFilters = {
	status?: string;
	placed_from?: string;
	placed_to?: string;
	stock?: string;
};

const placed: FilterBarField = {
	key: 'placed',
	label: 'Placed',
	type: 'date-range',
	presets: DAY_PRESETS
};

export const ORDER_FILTER_FIELDS: FilterBarField[] = [
	{
		key: 'status',
		label: 'Status',
		type: 'select',
		// `quotation_draft` is a state of Go's enum no order is ever in (an order starts approved)
		options: orderStateSchema.options
			.filter((s) => s !== 'quotation_draft')
			.map((s) => ({ value: s, label: ORDER_STATE_LABEL[s] }))
	},
	placed,
	{
		key: 'stock',
		label: 'Stock',
		type: 'select',
		options: [{ value: 'short', label: 'Stock short' }]
	}
];

export const QUOTATION_FILTER_FIELDS: FilterBarField[] = [
	{
		key: 'status',
		label: 'Status',
		type: 'select',
		options: quotationStateSchema.options.map((s) => ({
			value: s,
			label: QUOTATION_STATE_LABEL[s]
		}))
	},
	placed
];
