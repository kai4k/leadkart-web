/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BulkReassignWorkItemsRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const BulkReassignWorkItemsRequest = /*#__PURE__*/ z
	.object({
		to_assignee_membership_id: /*#__PURE__*/ z.string().uuid(),
		reason: /*#__PURE__*/ z.string().max(1000),
		work_item_ids: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string().uuid()).max(500).optional(),
		from_assignee_membership_id: /*#__PURE__*/ z.string().uuid().optional()
	})
	.passthrough();
