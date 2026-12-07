/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ImportChunkRefusedProblem` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { BulkImportRowResult } from './BulkImportRowResult';
import { ErrorResponse } from './ErrorResponse';

export const ImportChunkRefusedProblem = /*#__PURE__*/ ErrorResponse.and(
	z.object({ results: z.array(BulkImportRowResult) }).passthrough()
);
