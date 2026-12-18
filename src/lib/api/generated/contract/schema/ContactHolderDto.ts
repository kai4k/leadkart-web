/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ContactHolderDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ContactHolderDto = /*#__PURE__*/ z
	.object({
		kind: /*#__PURE__*/ z.enum(['contact', 'lead']),
		id: /*#__PURE__*/ z.string().uuid(),
		state: /*#__PURE__*/ z.string(),
		at: /*#__PURE__*/ z.string().datetime({ offset: true })
	})
	.passthrough();
