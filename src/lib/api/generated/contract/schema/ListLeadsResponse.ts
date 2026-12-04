/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ListLeadsResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { CrmLeadDto } from './CrmLeadDto';

export const ListLeadsResponse = /*#__PURE__*/ z
	.object({ items: z.array(CrmLeadDto), has_more: z.boolean(), next_cursor: z.string().optional() })
	.passthrough();
