/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreateSavedViewRequest` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const CreateSavedViewRequest = /*#__PURE__*/ z
	.object({
		alerts: /*#__PURE__*/ z.boolean().optional(),
		list_key: /*#__PURE__*/ z.string(),
		name: /*#__PURE__*/ z.string().max(60),
		visibility: /*#__PURE__*/ z.enum(['private', 'team']),
		payload: /*#__PURE__*/ z.object({}).partial().passthrough()
	})
	.passthrough();
