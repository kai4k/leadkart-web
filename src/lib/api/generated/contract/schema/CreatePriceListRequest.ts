/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreatePriceListRequest` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const CreatePriceListRequest = /*#__PURE__*/ z
	.object({
		name: /*#__PURE__*/ z.string(),
		tier: /*#__PURE__*/ z.enum(['ptr', 'pts', 'party']),
		customer_lead_id: /*#__PURE__*/ z.string().uuid().optional(),
		valid_from: /*#__PURE__*/ z.string(),
		valid_to: /*#__PURE__*/ z.string().optional(),
		copy_from_id: /*#__PURE__*/ z.string().uuid().optional()
	})
	.passthrough();
