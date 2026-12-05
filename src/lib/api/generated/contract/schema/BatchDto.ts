/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BatchDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const BatchDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		product_id: z.string().uuid(),
		tenant_id: z.string().uuid(),
		batch_number: z.string().min(1).max(100),
		manufacture_date: z.string().datetime({ offset: true }),
		expiry_month: z.string().regex(/^[0-9]{4}-(0[1-9]|1[0-2])$/),
		expiry_date: z.string().datetime({ offset: true }),
		manufacturer_name: z.string().min(1).max(200),
		manufacturing_licence_number: z.string().min(1).max(100),
		mrp_paise: z.number().int().gte(0),
		purchase_price_paise: z.number().int().gte(0),
		quantity_on_hand: z.number().int().gte(0),
		quantity_reserved: z.number().int().gte(0),
		quantity_quarantined: z.number().int().gte(0),
		quantity_available: z.number().int().gte(0),
		quantity_unsellable: z.number().int().gte(0),
		sellable: z.boolean(),
		last_sellable_day: z.string(),
		past_printed_expiry: z.boolean(),
		version: z.number().int(),
		created_at: z.string().datetime({ offset: true }),
		updated_at: z.string().datetime({ offset: true })
	})
	.passthrough();
