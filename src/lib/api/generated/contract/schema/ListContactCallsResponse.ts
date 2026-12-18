/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ListContactCallsResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { VerificationCallDto } from './VerificationCallDto';

export const ListContactCallsResponse = /*#__PURE__*/ z
	.object({
		items: /*#__PURE__*/ z.array(VerificationCallDto),
		has_more: /*#__PURE__*/ z.boolean(),
		next_cursor: /*#__PURE__*/ z.string().optional(),
		sort: /*#__PURE__*/ z.string()
	})
	.passthrough();
