/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ListHolidaysResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { HolidayDto } from './HolidayDto';

export const ListHolidaysResponse = /*#__PURE__*/ z
	.object({ items: /*#__PURE__*/ z.array(HolidayDto), has_more: /*#__PURE__*/ z.boolean() })
	.passthrough();
