/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `SetActivityTargetsRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ActivityTargetChanges } from './ActivityTargetChanges';

export const SetActivityTargetsRequest = /*#__PURE__*/ z.object({
	plans: /*#__PURE__*/ z
		.array(
			/*#__PURE__*/ z.object({
				membership_id: /*#__PURE__*/ z.string().uuid(),
				version: /*#__PURE__*/ z.number().int().gte(0),
				targets: ActivityTargetChanges
			})
		)
		.max(500)
});
