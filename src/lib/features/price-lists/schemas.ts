/** Price lists as Go sends them (`/v1/orders/price-lists`, the generated contract) and the sheets' forms. */
import { z } from 'zod';
import type {
	CreatePriceListRequest as GoCreate,
	UpdatePriceListRequest as GoUpdate,
	SetPriceListItemsRequest as GoItems,
	PriceListDetailDto as GoDetail,
	PriceListListResponse as GoList
} from '#lib/api/generated/contract/orders.ts';
import { parseRateLines, RATE_LINES_MAX } from './rate-lines';

export {
	PriceListDetailDto as priceListDetailSchema,
	PriceListListResponse as priceListListSchema
} from '#lib/api/generated/contract/orders.ts';

export type CreatePriceListRequest = z.input<typeof GoCreate>;
export type UpdatePriceListRequest = z.input<typeof GoUpdate>;
export type SetPriceListItemsRequest = z.input<typeof GoItems>;

export type PriceListDetail = z.output<typeof GoDetail>;
export type PriceListRow = z.output<typeof GoList>['items'][number];
export type PriceListTier = PriceListRow['tier'];

export interface ListPriceListsParams {
	tier?: PriceListTier;
}

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'form.required');

const endsAfterStart = (v: { valid_from: string; valid_to?: string }) =>
	!v.valid_to || v.valid_to >= v.valid_from;
const partyHasCustomer = (v: { tier: string; customer_lead_id: string }) =>
	v.tier !== 'party' || v.customer_lead_id !== '';

/** A new list, and the edit of one (which keeps its tier and customer). */
export const priceListFormSchema = z
	.object({
		name: z.string().trim().min(1, 'form.required').max(100),
		tier: z.enum(['ptr', 'pts', 'party']),
		customer_lead_id: z.string(),
		valid_from: day,
		valid_to: z.string().optional(),
		// the version the fields were seeded from (an edit): Go refuses the save (409) when the list moved on
		version: z.number()
	})
	.refine(endsAfterStart, { path: ['valid_to'], message: 'form.errors.beforeValidFrom' })
	.refine(partyHasCustomer, {
		path: ['customer_lead_id'],
		message: 'form.required'
	});
export type PriceListForm = z.output<typeof priceListFormSchema>;

export const ratesFormSchema = z.object({
	rates: z
		.string()
		.trim()
		.min(1, 'form.required')
		.refine((v) => {
			const { items, badLines } = parseRateLines(v);
			return badLines.length === 0 && items.length <= RATE_LINES_MAX;
		}, 'form.errors.rateLines')
});
