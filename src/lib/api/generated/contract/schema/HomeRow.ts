/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `HomeRow` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { HomeSubject } from './HomeSubject';

export const HomeRow = /*#__PURE__*/ z
	.object({
		id: z.string(),
		kind: z.string(),
		flag: z.union([
			z.enum(['overdue', 'expiring', 'expired', 'late', 'over_24h', 'held', 'low']),
			z.null()
		]),
		subject: HomeSubject,
		amount_paise: z.union([z.number(), z.null()]),
		document_kind: z.literal('opening').optional()
	})
	.passthrough();
