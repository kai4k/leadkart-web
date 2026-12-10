/**
 * The bulk-import contract as Go sends it: the generated schemas, unchanged. The import log is its own module in Go
 * (`imports`); the strict chunk answer is generated under `users` (the first kind), the per-row one under `purchase`
 * (every workbook kind answers it, ADR 0081).
 */
export {
	ImportLogEntry as importLogEntrySchema,
	ListImportsResponse as listImportsResponseSchema
} from '#lib/api/generated/contract/imports.ts';
export { BulkLandingAnswer as bulkLandingAnswerSchema } from '#lib/api/generated/contract/purchase.ts';
export { BulkImportAnswer as bulkImportAnswerSchema } from '#lib/api/generated/contract/users.ts';
