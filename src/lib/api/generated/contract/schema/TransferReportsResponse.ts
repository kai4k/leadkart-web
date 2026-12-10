/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `TransferReportsResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const TransferReportsResponse = /*#__PURE__*/ z
	.object({
		moved: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string().uuid()),
		skipped: /*#__PURE__*/ z.array(
			/*#__PURE__*/ z
				.object({
					user_id: /*#__PURE__*/ z.string().uuid(),
					code: /*#__PURE__*/ z.enum(['manager_not_eligible', 'insufficient_rank', 'forbidden'])
				})
				.passthrough()
		)
	})
	.passthrough();
