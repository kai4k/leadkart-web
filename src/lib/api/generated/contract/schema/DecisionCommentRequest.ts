/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `DecisionCommentRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const DecisionCommentRequest = /*#__PURE__*/ z
	.object({ comment: /*#__PURE__*/ z.string() })
	.partial()
	.passthrough();
