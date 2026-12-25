/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `LeadDuplicatesResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { DuplicateLeadDto } from './DuplicateLeadDto';

export const LeadDuplicatesResponse = /*#__PURE__*/ z
	.object({
		items: /*#__PURE__*/ z.array(DuplicateLeadDto),
		hidden_matches: /*#__PURE__*/ z.number().int()
	})
	.passthrough();
