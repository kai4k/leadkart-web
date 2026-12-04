/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `AddBatchRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const AddBatchRequest = /*#__PURE__*/ z
	.object({
		batch_number: z.string().min(1).max(100),
		manufacture_date: z.string().datetime({ offset: true }),
		expiry_month: z.string().regex(/^[0-9]{4}-(0[1-9]|1[0-2])$/),
		manufacturer_name: z.string().min(1).max(200),
		manufacturing_licence_number: z.string().min(1).max(100),
		mrp_paise: z.number().int().gte(0),
		purchase_price_paise: z.number().int().gte(0),
		initial_quantity: z.number().int().gte(0).optional()
	})
	.passthrough();
