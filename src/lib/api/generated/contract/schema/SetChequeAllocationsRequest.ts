/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `SetChequeAllocationsRequest` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';
import { ChequeAllocationDto } from './ChequeAllocationDto';

export const SetChequeAllocationsRequest = /*#__PURE__*/ z
	.object({ allocations: /*#__PURE__*/ z.array(ChequeAllocationDto) })
	.passthrough();
