/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CustomerAccountImportRow` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CustomerAccountImportRow = /*#__PURE__*/ z
	.object({
		source_key: /*#__PURE__*/ z.string(),
		credit_limit: /*#__PURE__*/ z.string(),
		terms_days: /*#__PURE__*/ z.string()
	})
	.partial();
