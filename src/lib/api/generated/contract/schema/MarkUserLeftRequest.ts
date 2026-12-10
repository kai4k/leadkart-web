/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `MarkUserLeftRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { HandoverRequestDto } from './HandoverRequestDto';

export const MarkUserLeftRequest = /*#__PURE__*/ z
	.object({
		reason: /*#__PURE__*/ z.string().min(1).max(500),
		handover: /*#__PURE__*/ HandoverRequestDto.optional()
	})
	.passthrough();
