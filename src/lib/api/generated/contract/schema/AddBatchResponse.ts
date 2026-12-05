/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `AddBatchResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const AddBatchResponse = /*#__PURE__*/ z
	.object({ batch_id: z.string().uuid(), warnings: z.array(z.literal('past_sellable_cutoff')) })
	.passthrough();
