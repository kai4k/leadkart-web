/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PriceListDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const PriceListDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		name: /*#__PURE__*/ z.string(),
		tier: /*#__PURE__*/ z.enum(['ptr', 'pts', 'party']),
		customer_lead_id: /*#__PURE__*/ z.string().uuid().optional(),
		customer_name: /*#__PURE__*/ z.string().optional(),
		valid_from: /*#__PURE__*/ z.string(),
		valid_to: /*#__PURE__*/ z.string().optional(),
		status: /*#__PURE__*/ z.enum(['draft', 'active', 'withdrawn']),
		display_status: /*#__PURE__*/ z.enum(['draft', 'active', 'upcoming', 'expired', 'withdrawn']),
		started: /*#__PURE__*/ z.boolean(),
		version: /*#__PURE__*/ z.number().int(),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		updated_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional()
	})
	.passthrough();
