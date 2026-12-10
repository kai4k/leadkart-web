/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreateConsignmentNoteResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CreateConsignmentNoteResponse = /*#__PURE__*/ z
	.object({
		consignment_note_id: /*#__PURE__*/ z.string().uuid(),
		already_existed: /*#__PURE__*/ z.boolean()
	})
	.passthrough();
