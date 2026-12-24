/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `SchemeDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const SchemeDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		name: /*#__PURE__*/ z.string(),
		product_id: /*#__PURE__*/ z.string().uuid(),
		sku: /*#__PURE__*/ z.string(),
		product_name: /*#__PURE__*/ z.string(),
		buy_quantity: /*#__PURE__*/ z.number().int(),
		free_quantity: /*#__PURE__*/ z.number().int(),
		applies_to: /*#__PURE__*/ z.enum(['all', 'customers']),
		valid_from: /*#__PURE__*/ z.string(),
		valid_to: /*#__PURE__*/ z.string().optional(),
		status: /*#__PURE__*/ z.enum(['active', 'inactive']),
		display_status: /*#__PURE__*/ z.enum(['active', 'inactive', 'upcoming', 'expired']),
		version: /*#__PURE__*/ z.number().int(),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		updated_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional()
	})
	.passthrough();
