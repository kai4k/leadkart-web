/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BulkImportUserRow` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const BulkImportUserRow = /*#__PURE__*/ z.object({
	first_name: /*#__PURE__*/ z.string(),
	last_name: /*#__PURE__*/ z.string(),
	email: /*#__PURE__*/ z.string(),
	role_ids: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string().uuid()),
	manager_email: /*#__PURE__*/ z.string().optional(),
	manager_in_import: /*#__PURE__*/ z.boolean().optional(),
	mobile: /*#__PURE__*/ z.string().optional()
});
