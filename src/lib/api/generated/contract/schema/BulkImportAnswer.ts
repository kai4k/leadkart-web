/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BulkImportAnswer` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { BulkImportRowResult } from './BulkImportRowResult';

export const BulkImportAnswer = /*#__PURE__*/ z
	.object({ results: /*#__PURE__*/ z.array(BulkImportRowResult) })
	.passthrough();
