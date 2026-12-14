/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ChangeDueDateRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ChangeDueDateRequest = /*#__PURE__*/ z
	.object({ due_on: /*#__PURE__*/ z.string(), reason: /*#__PURE__*/ z.string().min(1).max(500) })
	.passthrough();
