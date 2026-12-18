/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BulkChangeResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const BulkChangeResponse = /*#__PURE__*/ z
	.object({
		batch_id: /*#__PURE__*/ z.string().uuid(),
		changed: /*#__PURE__*/ z.number().int(),
		skipped: /*#__PURE__*/ z.array(
			/*#__PURE__*/ z
				.object({
					lead_id: /*#__PURE__*/ z.string().uuid(),
					code: /*#__PURE__*/ z.enum([
						'lead_not_found',
						'lead_terminal',
						'stage_not_allowed',
						'unchanged'
					])
				})
				.passthrough()
		)
	})
	.passthrough();
