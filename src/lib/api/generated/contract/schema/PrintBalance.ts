/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PrintBalance` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PrintBalance = /*#__PURE__*/ z
	.object({ paise: /*#__PURE__*/ z.number().int(), side: /*#__PURE__*/ z.string() })
	.passthrough();
