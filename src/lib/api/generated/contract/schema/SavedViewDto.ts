/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `SavedViewDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const SavedViewDto = /*#__PURE__*/ z
	.object({
		alerts: /*#__PURE__*/ z.boolean(),
		id: /*#__PURE__*/ z.string().uuid(),
		name: /*#__PURE__*/ z.string(),
		visibility: /*#__PURE__*/ z.enum(['private', 'team']),
		mine: /*#__PURE__*/ z.boolean(),
		is_default: /*#__PURE__*/ z.boolean(),
		payload: /*#__PURE__*/ z.object({}).partial().passthrough(),
		created_by_membership_id: /*#__PURE__*/ z.string().uuid(),
		updated_at: /*#__PURE__*/ z.string().datetime({ offset: true })
	})
	.passthrough();
