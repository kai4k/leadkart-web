/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreateLeadRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { GstStateCode } from './GstStateCode';

export const CreateLeadRequest = /*#__PURE__*/ z.object({
	contact_name: z.string().max(200),
	phone_e164: z.string(),
	city: z.string().optional(),
	district: z.string().optional(),
	state_code: GstStateCode.optional(),
	pincode: z.string(),
	business_type: z.enum(['PCD', 'ThirdParty']).optional(),
	medicine_system: z.enum(['Allopathic', 'Ayurvedic']).optional(),
	assignee_membership_id: z.string().uuid().optional()
});
