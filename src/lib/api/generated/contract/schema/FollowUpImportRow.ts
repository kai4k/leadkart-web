/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `FollowUpImportRow` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const FollowUpImportRow = /*#__PURE__*/ z
	.object({
		source_key: /*#__PURE__*/ z.string(),
		lead_key: /*#__PURE__*/ z.string(),
		date: /*#__PURE__*/ z.string(),
		outcome: /*#__PURE__*/ z.string(),
		notes: /*#__PURE__*/ z.string(),
		by_mobile: /*#__PURE__*/ z.string(),
		by_email: /*#__PURE__*/ z.string(),
		by_name: /*#__PURE__*/ z.string()
	})
	.partial();
