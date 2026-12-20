/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ListPermissionRequestsResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PermissionRequestDto } from './PermissionRequestDto';

export const ListPermissionRequestsResponse = /*#__PURE__*/ z
	.object({
		requests: /*#__PURE__*/ z.array(PermissionRequestDto),
		has_more: /*#__PURE__*/ z.boolean(),
		sort: /*#__PURE__*/ z.enum(['created:asc', 'created:desc']),
		next_cursor: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
