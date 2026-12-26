/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `Compared` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PeriodRange } from './PeriodRange';

export const Compared = /*#__PURE__*/ z
	.object({ current: PeriodRange, against: PeriodRange, month_to_date: /*#__PURE__*/ z.boolean() })
	.passthrough();
