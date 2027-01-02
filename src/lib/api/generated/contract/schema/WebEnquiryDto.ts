/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `WebEnquiryDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const WebEnquiryDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		lead_id: /*#__PURE__*/ z.string().uuid(),
		contact_name: /*#__PURE__*/ z.string(),
		phone: /*#__PURE__*/ z.string(),
		city: /*#__PURE__*/ z.string().optional(),
		pincode: /*#__PURE__*/ z.string(),
		message: /*#__PURE__*/ z.string().optional(),
		existing_lead: /*#__PURE__*/ z.boolean(),
		received_at: /*#__PURE__*/ z.string().datetime({ offset: true })
	})
	.passthrough();
