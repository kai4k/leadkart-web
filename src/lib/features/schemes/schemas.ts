/** Schemes as Go sends them (`/v1/orders/schemes`, the generated contract) and the sheet's form. */
import { z } from 'zod';
import type {
	CreateSchemeRequest as GoCreate,
	UpdateSchemeRequest as GoUpdate,
	SchemeDetailDto as GoDetail,
	SchemeListResponse as GoList
} from '#lib/api/generated/contract/orders.ts';

export {
	CreateSchemeResponse as createSchemeResponseSchema,
	SchemeDetailDto as schemeDetailSchema,
	SchemeListResponse as schemeListSchema
} from '#lib/api/generated/contract/orders.ts';

export type CreateSchemeRequest = z.input<typeof GoCreate>;
export type UpdateSchemeRequest = z.input<typeof GoUpdate>;

export type SchemeDetail = z.output<typeof GoDetail>;
export type SchemeRow = z.output<typeof GoList>['items'][number];
export type SchemeStatus = SchemeRow['display_status'];

export interface ListSchemesParams {
	status?: SchemeStatus;
	/** The scheme's name starts with this. */
	q?: string;
}

/** Go takes at most 500 customers on one scheme. */
const SCHEME_CUSTOMERS_MAX = 500;

const quantity = z.number({ error: 'form.required' }).int('form.required').min(1, 'form.required');

const forAll = (v: { applies_to: string }) => v.applies_to === 'all';

export const schemeFormSchema = z
	.object({
		name: z.string().trim().min(1, 'form.required'),
		product_id: z.string().min(1, 'form.required'),
		buy_quantity: quantity,
		free_quantity: quantity,
		applies_to: z.enum(['all', 'customers']),
		customers: z
			.array(z.object({ lead_id: z.string(), name: z.string() }))
			.max(SCHEME_CUSTOMERS_MAX, 'form.required'),
		valid_from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'form.required'),
		valid_to: z.string().optional(),
		// the version the fields were seeded from (an edit): Go refuses the save (409) when the scheme moved on
		version: z.number()
	})
	.refine((v) => !v.valid_to || v.valid_to >= v.valid_from, {
		path: ['valid_to'],
		message: 'form.errors.beforeValidFrom'
	})
	.refine((v) => forAll(v) || v.customers.length > 0, {
		path: ['customers'],
		message: 'form.required'
	});
export type SchemeForm = z.output<typeof schemeFormSchema>;
