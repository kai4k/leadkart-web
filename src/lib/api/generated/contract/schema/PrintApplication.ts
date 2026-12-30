/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PrintApplication` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PrintApplication = /*#__PURE__*/ z
	.object({ number: /*#__PURE__*/ z.string(), amount_paise: /*#__PURE__*/ z.number().int() })
	.passthrough();
