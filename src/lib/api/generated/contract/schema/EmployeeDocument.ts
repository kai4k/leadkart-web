/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `EmployeeDocument` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const EmployeeDocument = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		kind: /*#__PURE__*/ z.enum(['id_proof', 'address_proof', 'pan', 'offer_letter', 'other']),
		title: /*#__PURE__*/ z.string(),
		content_type: /*#__PURE__*/ z.enum(['application/pdf', 'image/png', 'image/jpeg']),
		size_bytes: /*#__PURE__*/ z.number().int(),
		uploaded_by: /*#__PURE__*/ z
			.object({ id: /*#__PURE__*/ z.string(), name: /*#__PURE__*/ z.string() })
			.passthrough(),
		uploaded_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		archived_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		archive_reason: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
