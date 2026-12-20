/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `UpdateSavedViewRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const UpdateSavedViewRequest = /*#__PURE__*/ z
	.object({
		name: /*#__PURE__*/ z.string().max(60),
		visibility: /*#__PURE__*/ z.enum(['private', 'team']),
		payload: /*#__PURE__*/ z.object({}).partial().passthrough()
	})
	.partial()
	.passthrough();
