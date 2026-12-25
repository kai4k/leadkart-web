/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `LeadContactDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const LeadContactDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		name: /*#__PURE__*/ z.string(),
		role: /*#__PURE__*/ z.string().optional(),
		phone_e164: /*#__PURE__*/ z.string().optional(),
		email: /*#__PURE__*/ z.string().optional(),
		active: /*#__PURE__*/ z.boolean(),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		updated_at: /*#__PURE__*/ z.string().datetime({ offset: true })
	})
	.passthrough();
