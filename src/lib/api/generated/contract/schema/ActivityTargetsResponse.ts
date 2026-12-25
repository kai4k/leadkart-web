/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ActivityTargetsResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ActivityTargetsMember } from './ActivityTargetsMember';

export const ActivityTargetsResponse = /*#__PURE__*/ z
	.object({
		period: /*#__PURE__*/ z.string(),
		months: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()),
		members: /*#__PURE__*/ z.array(ActivityTargetsMember)
	})
	.passthrough();
