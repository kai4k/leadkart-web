/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `EditReportRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const EditReportRequest = /*#__PURE__*/ z
	.object({ notes: /*#__PURE__*/ z.string(), plan: /*#__PURE__*/ z.string() })
	.partial()
	.passthrough();
