/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ContactUploadApprovalDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ContactUploadApprovalDto = /*#__PURE__*/ z
	.object({
		tier: /*#__PURE__*/ z.string(),
		sale_limit: /*#__PURE__*/ z.number().int().nullable(),
		price_override_paisa: /*#__PURE__*/ z.number().int().nullable(),
		reason: /*#__PURE__*/ z.string(),
		by: /*#__PURE__*/ z.string().uuid(),
		at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		approved_count: /*#__PURE__*/ z.number().int().optional()
	})
	.passthrough();
