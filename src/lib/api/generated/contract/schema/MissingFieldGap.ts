/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `MissingFieldGap` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const MissingFieldGap = /*#__PURE__*/ z
	.object({
		field: z.string(),
		blocks: z.array(
			z.enum([
				'quoting',
				'invoicing',
				'selling',
				'calling',
				'dispatch',
				'purchasing',
				'receiving_goods'
			])
		)
	})
	.passthrough();
