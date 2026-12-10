/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BulkLandingBatchesRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { BulkImportBatchRow } from './BulkImportBatchRow';

export const BulkLandingBatchesRequest = /*#__PURE__*/ z.object({
	dry_run: z.boolean(),
	import_id: z.string().uuid().optional(),
	file_name: z.string().min(1).max(255),
	last_chunk: z.boolean(),
	assume_keys: z.record(z.string(), z.array(z.string())).optional(),
	rows: z.array(BulkImportBatchRow).min(1).max(500)
});
