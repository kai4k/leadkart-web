/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ListWebEnquiriesResponse` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';
import { WebEnquiryDto } from './WebEnquiryDto';

export const ListWebEnquiriesResponse = /*#__PURE__*/ z
	.object({
		items: /*#__PURE__*/ z.array(WebEnquiryDto),
		has_more: /*#__PURE__*/ z.boolean(),
		next_cursor: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
