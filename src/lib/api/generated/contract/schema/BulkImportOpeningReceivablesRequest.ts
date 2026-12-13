/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BulkImportOpeningReceivablesRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { BulkAssumeTaken } from './BulkAssumeTaken';
import { OpeningReceivableImportRow } from './OpeningReceivableImportRow';

export const BulkImportOpeningReceivablesRequest = /*#__PURE__*/ z.object({
	dry_run: /*#__PURE__*/ z.boolean(),
	import_id: /*#__PURE__*/ z.string().uuid().optional(),
	file_name: /*#__PURE__*/ z.string().min(1).max(255),
	last_chunk: /*#__PURE__*/ z.boolean(),
	assume_keys: /*#__PURE__*/ z
		.record(/*#__PURE__*/ z.string(), /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()))
		.optional(),
	assume_taken: /*#__PURE__*/ BulkAssumeTaken.optional(),
	rows: /*#__PURE__*/ z.array(OpeningReceivableImportRow).min(1).max(500)
});
