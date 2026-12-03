/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `MintCreditNoteRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const MintCreditNoteRequest = /*#__PURE__*/ z
	.object({
		reason: z.string().min(1),
		lines: z
			.array(
				z
					.object({ line: z.number().int().gte(0), taxable_value_paise: z.number().int().gte(1) })
					.passthrough()
			)
			.min(1)
	})
	.passthrough();
