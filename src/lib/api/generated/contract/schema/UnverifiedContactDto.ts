/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `UnverifiedContactDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const UnverifiedContactDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		state: z.enum(['new', 'in_call', 'verified', 'rejected', 'busy']),
		contact_name: z.string(),
		mobile_e164: z.string(),
		city: z.string().optional(),
		state_geo: z.string().optional(),
		created_at: z.string().datetime({ offset: true }),
		created_by_membership_id: z.string().uuid()
	})
	.passthrough();
