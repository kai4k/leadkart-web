/** The filter bars of the orders and quotations lists: static config over the enums Go accepts. */
import type { FilterBarField } from '#lib/components/data/index.ts';
import { DAY_PRESETS } from '#lib/utils/period-presets.ts';
import { orderStateSchema, quotationStateSchema } from './schemas';
import { ORDER_STATE_LABEL, QUOTATION_STATE_LABEL } from './view-models';

const placed: FilterBarField = {
	key: 'placed',
	label: 'Placed',
	type: 'date-range',
	presets: DAY_PRESETS
};

const amount: FilterBarField = { key: 'amount', label: 'Amount', type: 'amount-range' };

const yesNo = (key: string, yes: string, no: string, label: string): FilterBarField => ({
	key,
	label,
	type: 'select',
	options: [
		{ value: 'true', label: yes },
		{ value: 'false', label: no }
	]
});

export const ORDER_FILTER_FIELDS: FilterBarField[] = [
	{
		key: 'status',
		label: 'Status',
		type: 'multi-select',
		// `quotation_draft` is a state of Go's enum no order is ever in (an order starts approved)
		options: orderStateSchema.options
			.filter((s) => s !== 'quotation_draft')
			.map((s) => ({ value: s, label: ORDER_STATE_LABEL[s] }))
	},
	placed,
	amount,
	{
		key: 'stock',
		label: 'Stock',
		type: 'select',
		options: [{ value: 'short', label: 'Stock short' }]
	},
	yesNo('invoiced', 'Invoiced', 'Not invoiced', 'Invoice'),
	yesNo('dispatched', 'Dispatched', 'Not dispatched', 'Dispatch')
];

export const QUOTATION_FILTER_FIELDS: FilterBarField[] = [
	{
		key: 'status',
		label: 'Status',
		type: 'multi-select',
		options: quotationStateSchema.options.map((s) => ({
			value: s,
			label: QUOTATION_STATE_LABEL[s]
		}))
	},
	placed,
	amount,
	{ key: 'needs_approval', label: 'Needs approval', type: 'boolean' }
];
