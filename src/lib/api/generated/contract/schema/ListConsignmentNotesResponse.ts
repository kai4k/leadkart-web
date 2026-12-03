/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ListConsignmentNotesResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ConsignmentNoteDto } from './ConsignmentNoteDto';

export const ListConsignmentNotesResponse = /*#__PURE__*/ z
	.object({
		items: z.array(ConsignmentNoteDto),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
