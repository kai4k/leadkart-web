/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BulkApproveResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const BulkApproveResponse = /*#__PURE__*/ z
	.object({
		approved: /*#__PURE__*/ z.number().int(),
		skipped: /*#__PURE__*/ z.array(
			/*#__PURE__*/ z
				.object({ approval_id: /*#__PURE__*/ z.string().uuid(), code: /*#__PURE__*/ z.string() })
				.passthrough()
		)
	})
	.passthrough();
