/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `postApiv1documentsKindIdSourceIdshareLinks_Body` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const postApiv1documentsKindIdSourceIdshareLinks_Body = /*#__PURE__*/ z
	.object({
		variant: /*#__PURE__*/ z.enum(['print', 'share']).default('share'),
		expires_in_days: /*#__PURE__*/ z.number().int().gte(1).lte(30).default(7),
		from: /*#__PURE__*/ z.string(),
		to: /*#__PURE__*/ z.string()
	})
	.partial();
