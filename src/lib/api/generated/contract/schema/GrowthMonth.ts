/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `GrowthMonth` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { GrowthFigures } from './GrowthFigures';

export const GrowthMonth = /*#__PURE__*/ z
	.object({
		month: /*#__PURE__*/ z.string(),
		metrics: GrowthFigures,
		through: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
