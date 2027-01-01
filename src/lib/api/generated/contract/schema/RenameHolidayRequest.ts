/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `RenameHolidayRequest` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const RenameHolidayRequest = /*#__PURE__*/ z
	.object({ name: /*#__PURE__*/ z.string() })
	.passthrough();
