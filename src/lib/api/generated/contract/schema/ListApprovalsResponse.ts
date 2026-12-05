/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ListApprovalsResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ApprovalDto } from './ApprovalDto';

export const ListApprovalsResponse = /*#__PURE__*/ z
	.object({
		items: z.array(ApprovalDto),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
