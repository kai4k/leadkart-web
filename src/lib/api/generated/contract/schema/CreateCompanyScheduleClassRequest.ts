/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreateCompanyScheduleClassRequest` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const CreateCompanyScheduleClassRequest = /*#__PURE__*/ z
	.object({ label: /*#__PURE__*/ z.string().max(40), reason: /*#__PURE__*/ z.string().max(500) })
	.passthrough();
