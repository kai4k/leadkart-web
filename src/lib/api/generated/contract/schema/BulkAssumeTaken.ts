/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BulkAssumeTaken` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const BulkAssumeTaken = /*#__PURE__*/ z.record(
	/*#__PURE__*/ z.string(),
	/*#__PURE__*/ z.string().min(1).max(200)
);
