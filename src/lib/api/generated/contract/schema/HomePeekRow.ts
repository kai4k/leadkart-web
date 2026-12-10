/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `HomePeekRow` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const HomePeekRow = /*#__PURE__*/ z
	.object({
		id: z.string(),
		document_kind: z.literal('opening').optional(),
		name: z.string(),
		ref: z.string().optional(),
		place: z.string().optional(),
		days: z.number().int().optional(),
		items: z.number().int().optional(),
		amount_paise: z.number().int().optional()
	})
	.passthrough();
