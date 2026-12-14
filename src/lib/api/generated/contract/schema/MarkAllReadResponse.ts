/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `MarkAllReadResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const MarkAllReadResponse = /*#__PURE__*/ z
	.object({ marked_read: /*#__PURE__*/ z.number().int() })
	.passthrough();
