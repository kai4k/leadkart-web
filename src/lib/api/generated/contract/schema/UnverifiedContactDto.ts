/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `UnverifiedContactDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const UnverifiedContactDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		state: /*#__PURE__*/ z.enum(['new', 'in_call', 'verified', 'rejected', 'busy']),
		contact_name: /*#__PURE__*/ z.string(),
		mobile_e164: /*#__PURE__*/ z.string(),
		city: /*#__PURE__*/ z.string().optional(),
		state_geo: /*#__PURE__*/ z.string().optional(),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		created_by_membership_id: /*#__PURE__*/ z.string().uuid(),
		do_not_contact: /*#__PURE__*/ z.boolean(),
		callback_at: /*#__PURE__*/ z.string().datetime({ offset: true }).nullable(),
		callback_end_at: /*#__PURE__*/ z.string().datetime({ offset: true }).nullable()
	})
	.passthrough();
