/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreateLeadContactResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CreateLeadContactResponse = /*#__PURE__*/ z
	.object({ id: /*#__PURE__*/ z.string().uuid() })
	.passthrough();
