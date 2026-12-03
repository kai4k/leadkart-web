/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ListBatchesResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { BatchDto } from './BatchDto';

export const ListBatchesResponse = /*#__PURE__*/ z
	.object({ items: z.array(BatchDto), has_more: z.boolean(), next_cursor: z.string().optional() })
	.passthrough();
