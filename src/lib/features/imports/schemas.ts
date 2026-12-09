/**
 * The bulk-import contract as Go sends it: the generated schemas, unchanged. The import log is its own module in Go
 * (`imports`); the chunk answer is the shared bulk contract every kind's endpoint answers (generated under `users`, the
 * first kind).
 */
export {
	ImportLogEntry as importLogEntrySchema,
	ListImportsResponse as listImportsResponseSchema
} from '#lib/api/generated/contract/imports.ts';
export { BulkImportAnswer as bulkImportAnswerSchema } from '#lib/api/generated/contract/users.ts';
