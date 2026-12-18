/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `AddLeadNoteRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const AddLeadNoteRequest = /*#__PURE__*/ z
	.object({ body: /*#__PURE__*/ z.string().min(1).max(2000) })
	.passthrough();
