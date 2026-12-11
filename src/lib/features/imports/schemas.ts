/**
 * The bulk-import contract as Go sends it: the generated schemas, unchanged. The import log is its own module in Go
 * (`imports`); the strict chunk answer is generated under `users` (the first kind). The workbook kinds' per-row answer
 * is read by their own gateway (`workbook/api.ts`).
 */
export {
	ImportLogEntry as importLogEntrySchema,
	ListImportsResponse as listImportsResponseSchema
} from '#lib/api/generated/contract/imports.ts';
export { BulkImportAnswer as bulkImportAnswerSchema } from '#lib/api/generated/contract/users.ts';
