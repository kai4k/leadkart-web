/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreateUnverifiedContactResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CreateUnverifiedContactResponse = /*#__PURE__*/ z
	.object({ contact_id: /*#__PURE__*/ z.string().uuid() })
	.passthrough();
