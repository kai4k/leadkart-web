/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `TransferReportsRequest` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const TransferReportsRequest = /*#__PURE__*/ z
	.object({
		manager_id: /*#__PURE__*/ z.string().uuid().optional(),
		reason: /*#__PURE__*/ z.string().min(1)
	})
	.passthrough();
