/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `DistributionRuleDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const DistributionRuleDto = /*#__PURE__*/ z
	.object({
		kind: /*#__PURE__*/ z.enum(['territory', 'round_robin']),
		pincode_prefixes: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()),
		districts: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()),
		states: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()),
		members: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string().uuid())
	})
	.passthrough();
