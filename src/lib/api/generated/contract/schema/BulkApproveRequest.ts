/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BulkApproveRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const BulkApproveRequest = /*#__PURE__*/ z.object({
	approval_ids: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string().uuid()).min(1).max(50),
	note: /*#__PURE__*/ z.string().optional()
});
