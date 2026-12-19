/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BulkDispatchRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const BulkDispatchRequest = /*#__PURE__*/ z.object({
	consignment_notes: /*#__PURE__*/ z
		.array(
			/*#__PURE__*/ z.object({
				consignment_note_id: /*#__PURE__*/ z.string().uuid(),
				docket_number: /*#__PURE__*/ z.string().min(1)
			})
		)
		.min(1)
});
