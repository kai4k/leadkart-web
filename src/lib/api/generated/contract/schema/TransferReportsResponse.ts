/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `TransferReportsResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const TransferReportsResponse = /*#__PURE__*/ z
	.object({
		moved: z.array(z.string().uuid()),
		skipped: z.array(
			z
				.object({
					user_id: z.string().uuid(),
					code: z.enum(['manager_not_eligible', 'insufficient_rank', 'forbidden'])
				})
				.passthrough()
		)
	})
	.passthrough();
