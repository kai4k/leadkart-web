/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `StockGapDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const StockGapDto = /*#__PURE__*/ z
	.object({
		batch_id: /*#__PURE__*/ z.string().uuid(),
		batch_number: /*#__PURE__*/ z.string(),
		field: /*#__PURE__*/ z.string()
	})
	.passthrough();
