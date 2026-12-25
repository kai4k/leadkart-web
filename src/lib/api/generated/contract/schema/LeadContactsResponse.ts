/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `LeadContactsResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { LeadContactDto } from './LeadContactDto';

export const LeadContactsResponse = /*#__PURE__*/ z
	.object({ items: /*#__PURE__*/ z.array(LeadContactDto) })
	.passthrough();
