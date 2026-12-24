/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `EnterStockCountRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const EnterStockCountRequest = /*#__PURE__*/ z
	.object({
		lines: /*#__PURE__*/ z
			.array(
				/*#__PURE__*/ z
					.object({
						batch_id: /*#__PURE__*/ z.string().uuid(),
						counted: /*#__PURE__*/ z.number().int().gte(0)
					})
					.passthrough()
			)
			.min(1)
			.max(500)
	})
	.passthrough();
