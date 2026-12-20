import { DAY_PRESETS } from '#lib/utils/period-presets.ts';
/** The filter bar of the Due list: static config over the statuses Go accepts. */
import type { FilterBarField, FilterBarOption } from '#lib/components/data/index.ts';
import { missingOptions } from '#lib/components/feedback/missing-options.ts';
import { OPENING_WORDS } from '#lib/components/feedback/opening-words.ts';

/** What the URL holds for the Due list. */
export type DueUrlFilters = {
	status?: string;
	bucket?: string;
	missing?: string;
	issued_from?: string;
	issued_to?: string;
	outstanding_min?: string;
	outstanding_max?: string;
	cheque_in_hand?: string;
};

export const DUE_FILTER_FIELDS: FilterBarField[] = [
	{
		key: 'status',
		label: 'Status',
		type: 'select',
		options: [
			{ value: 'overdue', label: 'Overdue' },
			{ value: 'due_today', label: 'Due today' },
			{ value: 'due_soon', label: 'Due soon' },
			{ value: 'not_due', label: 'Not due' }
		]
	},
	{
		key: 'bucket',
		label: 'Days late',
		type: 'select',
		options: [
			{ value: 'not_due', label: 'Not yet due' },
			{ value: '1-30', label: '1 to 30 days' },
			{ value: '31-60', label: '31 to 60 days' },
			{ value: '61-90', label: '61 to 90 days' },
			{ value: '90+', label: 'Over 90 days' }
		]
	},
	// the opening bills an import landed without a field ("Complete your data" opens this, lane OA)
	{
		key: 'missing',
		label: 'Missing',
		type: 'select',
		options: missingOptions(OPENING_WORDS)
	},
	{ key: 'issued', label: 'Issued', type: 'date-range', presets: DAY_PRESETS },
	{ key: 'outstanding', label: 'Outstanding', type: 'amount-range' },
	{ key: 'cheque_in_hand', label: 'Cheque in hand', type: 'boolean' }
];

export type ChequeUrlFilters = {
	cheque_from?: string;
	cheque_to?: string;
	amount_min?: string;
	amount_max?: string;
};
export const CHEQUE_FILTER_FIELDS: FilterBarField[] = [
	{ key: 'cheque', label: 'Cheque date', type: 'date-range', presets: DAY_PRESETS },
	{ key: 'amount', label: 'Amount', type: 'amount-range' },
	{ key: 'bank', label: 'Bank', type: 'text' }
];

export type SlipUrlFilters = {
	bank_account?: string[];
	state?: string[];
	date_from?: string;
	date_to?: string;
};
export const SLIP_FILTER_FIELDS: FilterBarField[] = [
	{
		key: 'state',
		label: 'Status',
		type: 'multi-select',
		options: [
			{ value: 'draft', label: 'Draft' },
			{ value: 'deposited', label: 'Deposited' }
		]
	},
	{ key: 'date', label: 'Made', type: 'date-range', presets: DAY_PRESETS }
];
/** The company's own accounts are read by the page, so their filter is built there. */
export const bankAccountField = (options: FilterBarOption[]): FilterBarField => ({
	key: 'bank_account',
	label: 'Bank account',
	type: 'multi-select',
	options
});

export type CustomerUrlFilters = { hold?: string; over_limit?: string; has_overdue?: string };
export const CUSTOMER_FILTER_FIELDS: FilterBarField[] = [
	{
		key: 'hold',
		label: 'Credit hold',
		type: 'select',
		options: [
			{ value: 'auto', label: 'Automatic' },
			{ value: 'on', label: 'On hold' },
			{ value: 'off', label: 'Hold off' }
		]
	},
	{ key: 'over_limit', label: 'Over limit', type: 'boolean' },
	{ key: 'has_overdue', label: 'Has overdue', type: 'boolean' }
];
