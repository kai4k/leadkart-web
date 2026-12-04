/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ListChequesResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ChequeDto } from './ChequeDto';

export const ListChequesResponse = /*#__PURE__*/ z
	.object({ items: z.array(ChequeDto), has_more: z.boolean(), next_cursor: z.string().optional() })
	.passthrough();
