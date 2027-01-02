/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ReverseCreditNoteRequest` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const ReverseCreditNoteRequest = /*#__PURE__*/ z
	.object({ reason: /*#__PURE__*/ z.string().max(1000) })
	.passthrough();
