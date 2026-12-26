/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `LeaderboardMetric` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const LeaderboardMetric = /*#__PURE__*/ z.enum([
	'sales',
	'collections',
	'conversions',
	'calls'
]);
