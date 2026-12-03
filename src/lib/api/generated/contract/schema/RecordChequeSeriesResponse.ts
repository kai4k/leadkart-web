/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `RecordChequeSeriesResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const RecordChequeSeriesResponse = /*#__PURE__*/ z
	.object({ ids: z.array(z.string().uuid()) })
	.passthrough();
