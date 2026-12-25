/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ActivityTargetsMember` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ActivityTargetsMember = /*#__PURE__*/ z
	.object({
		membership_id: /*#__PURE__*/ z.string().uuid(),
		name: /*#__PURE__*/ z.string(),
		reports_to: /*#__PURE__*/ z.string(),
		depth: /*#__PURE__*/ z.number().int(),
		can_set: /*#__PURE__*/ z.boolean(),
		version: /*#__PURE__*/ z.number().int(),
		targets: /*#__PURE__*/ z.record(/*#__PURE__*/ z.string(), /*#__PURE__*/ z.number().int()),
		achieved: /*#__PURE__*/ z.record(/*#__PURE__*/ z.string(), /*#__PURE__*/ z.number().int())
	})
	.passthrough();
