/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ListLeadNotesResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { LeadNoteDto } from './LeadNoteDto';

export const ListLeadNotesResponse = /*#__PURE__*/ z
	.object({
		items: /*#__PURE__*/ z.array(LeadNoteDto),
		has_more: /*#__PURE__*/ z.boolean(),
		next_cursor: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
