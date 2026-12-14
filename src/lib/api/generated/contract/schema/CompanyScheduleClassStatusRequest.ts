/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CompanyScheduleClassStatusRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CompanyScheduleClassStatusRequest = /*#__PURE__*/ z
	.object({ reason: /*#__PURE__*/ z.string().max(500) })
	.passthrough();
