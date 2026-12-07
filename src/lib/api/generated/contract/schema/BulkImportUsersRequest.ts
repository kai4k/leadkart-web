/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BulkImportUsersRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { BulkImportUserRow } from './BulkImportUserRow';

export const BulkImportUsersRequest = /*#__PURE__*/ z.object({
	dry_run: z.boolean(),
	import_id: z.string().uuid(),
	file_name: z.string().min(1).max(255),
	last_chunk: z.boolean(),
	rows: z.array(BulkImportUserRow).min(1).max(500)
});
