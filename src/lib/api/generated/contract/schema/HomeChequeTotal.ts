/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `HomeChequeTotal` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const HomeChequeTotal = /*#__PURE__*/ z
	.object({ count: z.number().int(), paise: z.number().int() })
	.passthrough();
