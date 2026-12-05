/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ListReceivablesResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ReceivableDto } from './ReceivableDto';

export const ListReceivablesResponse = /*#__PURE__*/ z
	.object({
		items: z.array(ReceivableDto),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
