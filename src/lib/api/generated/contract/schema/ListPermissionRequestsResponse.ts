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
		requests: z.array(PermissionRequestDto),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
