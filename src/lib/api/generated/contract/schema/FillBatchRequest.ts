/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `FillBatchRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const FillBatchRequest = /*#__PURE__*/ z
	.object({
		expiry: z.string().regex(/^[0-9]{4}-(0[1-9]|1[0-2])$/),
		manufacture_date: z.string().datetime({ offset: true }),
		mrp_paise: z.number().int().gte(0),
		purchase_price_paise: z.number().int().gte(0),
		manufacturer_name: z.string().min(1).max(200),
		manufacturing_licence_number: z.string().min(1).max(100)
	})
	.partial()
	.passthrough();
