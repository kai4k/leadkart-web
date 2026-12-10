/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BatchDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { MissingFieldGap } from './MissingFieldGap';

export const BatchDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		product_id: z.string().uuid(),
		tenant_id: z.string().uuid(),
		batch_number: z.string().min(1).max(100),
		manufacture_date: z.union([z.string(), z.null()]),
		expiry_month: z.union([z.string(), z.null()]),
		expiry_date: z.union([z.string(), z.null()]),
		manufacturer_name: z.union([z.string(), z.null()]),
		manufacturing_licence_number: z.union([z.string(), z.null()]),
		mrp_paise: z.union([z.number(), z.null()]),
		purchase_price_paise: z.union([z.number(), z.null()]),
		supplier_id: z.union([z.string(), z.null()]),
		missing_fields: z.array(MissingFieldGap),
		incomplete: z.boolean(),
		quantity_on_hand: z.number().int().gte(0),
		quantity_reserved: z.number().int().gte(0),
		quantity_quarantined: z.number().int().gte(0),
		quantity_available: z.number().int().gte(0),
		quantity_unsellable: z.number().int().gte(0),
		sellable: z.boolean(),
		last_sellable_day: z.union([z.string(), z.null()]),
		past_printed_expiry: z.boolean(),
		version: z.number().int(),
		created_at: z.string().datetime({ offset: true }),
		updated_at: z.string().datetime({ offset: true })
	})
	.passthrough();
