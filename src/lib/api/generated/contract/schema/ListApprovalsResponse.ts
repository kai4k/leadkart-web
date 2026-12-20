/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ListApprovalsResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ApprovalDto } from './ApprovalDto';
import { ListSort } from './ListSort';

export const ListApprovalsResponse = /*#__PURE__*/ z
	.object({
		items: /*#__PURE__*/ z.array(ApprovalDto),
		has_more: /*#__PURE__*/ z.boolean(),
		next_cursor: /*#__PURE__*/ z.string().optional(),
		sort: /*#__PURE__*/ ListSort.regex(/^[a-z][a-z0-9_]*(:(asc|desc))?$/)
	})
	.passthrough();
