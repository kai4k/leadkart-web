/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `MintCreditNoteResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const MintCreditNoteResponse = /*#__PURE__*/ z
	.object({
		credit_note_id: /*#__PURE__*/ z.string().uuid(),
		number_display: /*#__PURE__*/ z.string()
	})
	.passthrough();
