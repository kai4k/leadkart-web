/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `TierDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const TierDto = /*#__PURE__*/ z
	.object({
		code: /*#__PURE__*/ z.enum(['standard', 'priority', 'premium']),
		default_sale_limit: /*#__PURE__*/ z.number().int(),
		base_price_paisa: /*#__PURE__*/ z.number().int(),
		updated_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		updated_by: /*#__PURE__*/ z.string().uuid().nullable()
	})
	.passthrough();
