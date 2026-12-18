/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `LeadNoteDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const LeadNoteDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		lead_id: /*#__PURE__*/ z.string().uuid(),
		body: /*#__PURE__*/ z.string(),
		created_by_membership_id: /*#__PURE__*/ z.string().uuid(),
		by_name: /*#__PURE__*/ z.string().optional(),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true })
	})
	.passthrough();
