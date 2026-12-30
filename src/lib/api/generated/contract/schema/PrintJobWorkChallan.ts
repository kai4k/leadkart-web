/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PrintJobWorkChallan` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PrintJobWorkLine } from './PrintJobWorkLine';
import { PrintParty } from './PrintParty';
import { PrintSheet } from './PrintSheet';

export const PrintJobWorkChallan = /*#__PURE__*/ PrintSheet.and(
	/*#__PURE__*/ z
		.object({
			job_worker: PrintParty,
			place_of_supply: /*#__PURE__*/ z.string(),
			purpose: /*#__PURE__*/ z.string(),
			return_due_on: /*#__PURE__*/ z.string(),
			lines: /*#__PURE__*/ z.array(PrintJobWorkLine).optional(),
			total_paise: /*#__PURE__*/ z.number().int()
		})
		.passthrough()
);
