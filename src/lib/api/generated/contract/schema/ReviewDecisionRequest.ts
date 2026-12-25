/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ReviewDecisionRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ReviewDecisionRequest = /*#__PURE__*/ z
	.object({ comment: /*#__PURE__*/ z.string().max(1000) })
	.partial()
	.passthrough();
