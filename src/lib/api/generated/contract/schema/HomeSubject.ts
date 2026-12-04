/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `HomeSubject` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const HomeSubject = /*#__PURE__*/ z
	.object({
		name: z.string(),
		ref: z.string(),
		place: z.string(),
		at: z.string().datetime({ offset: true }),
		minutes: z.number().int(),
		days: z.number().int(),
		product: z.string(),
		batch: z.string(),
		boxes: z.number().int(),
		carrier: z.string(),
		items: z.number().int(),
		stage: z.string()
	})
	.partial()
	.passthrough();
