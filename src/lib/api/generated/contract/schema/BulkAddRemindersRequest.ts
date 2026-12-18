/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BulkAddRemindersRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const BulkAddRemindersRequest = /*#__PURE__*/ z
	.object({
		lead_ids: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string().uuid()).min(1).max(200),
		due_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		notes: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
