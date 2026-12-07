/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BulkImportUserRow` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const BulkImportUserRow = /*#__PURE__*/ z.object({
	first_name: z.string(),
	last_name: z.string(),
	email: z.string(),
	role_ids: z.array(z.string().uuid()),
	manager_email: z.string().optional(),
	manager_in_import: z.boolean().optional()
});
