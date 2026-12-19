/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BulkImportContactsRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ContactImportRow } from './ContactImportRow';

export const BulkImportContactsRequest = /*#__PURE__*/ z.object({
	dry_run: /*#__PURE__*/ z.boolean(),
	import_id: /*#__PURE__*/ z.string().uuid().optional(),
	file_name: /*#__PURE__*/ z.string().min(1).max(255),
	last_chunk: /*#__PURE__*/ z.boolean(),
	rows: /*#__PURE__*/ z.array(ContactImportRow).min(1).max(500)
});
