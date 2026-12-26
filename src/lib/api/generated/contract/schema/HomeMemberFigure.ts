/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `HomeMemberFigure` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { HomeDrill } from './HomeDrill';

export const HomeMemberFigure = /*#__PURE__*/ z
	.object({
		person_id: /*#__PURE__*/ z.string(),
		name: /*#__PURE__*/ z.string(),
		count: /*#__PURE__*/ z.number().int(),
		drill: HomeDrill
	})
	.partial()
	.passthrough();
