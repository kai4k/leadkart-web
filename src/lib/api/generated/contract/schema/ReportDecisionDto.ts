/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ReportDecisionDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ReportDecisionDto = /*#__PURE__*/ z
	.object({
		outcome: /*#__PURE__*/ z.string(),
		comment: /*#__PURE__*/ z.string(),
		by: /*#__PURE__*/ z.string().uuid(),
		by_name: /*#__PURE__*/ z.string(),
		at: /*#__PURE__*/ z.string().datetime({ offset: true })
	})
	.passthrough();
