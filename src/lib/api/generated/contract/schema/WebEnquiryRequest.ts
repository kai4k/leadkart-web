/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `WebEnquiryRequest` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const WebEnquiryRequest = /*#__PURE__*/ z.object({
	contact_name: /*#__PURE__*/ z.string().max(200),
	phone: /*#__PURE__*/ z.string(),
	city: /*#__PURE__*/ z.string().optional(),
	pincode: /*#__PURE__*/ z.string(),
	message: /*#__PURE__*/ z.string().optional(),
	consent: /*#__PURE__*/ z.boolean()
});
