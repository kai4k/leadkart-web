/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ListEmailChangeRequestsResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { EmailChangeRequestDto } from './EmailChangeRequestDto';

export const ListEmailChangeRequestsResponse = /*#__PURE__*/ z
	.object({
		requests: z.array(EmailChangeRequestDto),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
