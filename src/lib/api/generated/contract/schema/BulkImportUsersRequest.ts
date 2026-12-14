/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BulkImportUsersRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { BulkImportUserRow } from './BulkImportUserRow';

export const BulkImportUsersRequest = /*#__PURE__*/ z.object({
	dry_run: /*#__PURE__*/ z.boolean(),
	import_id: /*#__PURE__*/ z.string().uuid(),
	file_name: /*#__PURE__*/ z.string().min(1).max(255),
	last_chunk: /*#__PURE__*/ z.boolean(),
	rows: /*#__PURE__*/ z.array(BulkImportUserRow).min(1).max(500)
});
