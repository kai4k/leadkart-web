/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `TransferReportsRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const TransferReportsRequest = /*#__PURE__*/ z
	.object({ manager_id: z.string().uuid().optional(), reason: z.string().min(1) })
	.passthrough();
