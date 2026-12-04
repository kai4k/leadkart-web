/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreateCompanyScheduleClassRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CreateCompanyScheduleClassRequest = /*#__PURE__*/ z
	.object({ label: z.string().max(40), reason: z.string().max(500) })
	.passthrough();
