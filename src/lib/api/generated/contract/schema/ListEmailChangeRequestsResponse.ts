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
		requests: /*#__PURE__*/ z.array(EmailChangeRequestDto),
		has_more: /*#__PURE__*/ z.boolean(),
		next_cursor: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
