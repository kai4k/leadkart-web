/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `HomeLayout` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const HomeLayout = /*#__PURE__*/ z
	.object({
		kind: /*#__PURE__*/ z.enum(['owner', 'office', 'rep', 'accounts']),
		lanes: /*#__PURE__*/ z.array(/*#__PURE__*/ z.array(/*#__PURE__*/ z.string())),
		hidden: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()),
		reset: /*#__PURE__*/ z.boolean(),
		version: /*#__PURE__*/ z.number().int()
	})
	.passthrough();
