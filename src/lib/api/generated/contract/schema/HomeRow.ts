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
		id: /*#__PURE__*/ z.string(),
		kind: /*#__PURE__*/ z.string(),
		flag: /*#__PURE__*/ z.union([
			/*#__PURE__*/ z.enum(['overdue', 'expiring', 'expired', 'late', 'over_24h', 'held', 'low']),
			/*#__PURE__*/ z.null()
		]),
		subject: HomeSubject,
		amount_paise: /*#__PURE__*/ z.union([/*#__PURE__*/ z.number(), /*#__PURE__*/ z.null()]),
		document_kind: /*#__PURE__*/ z.literal('opening').optional()
	})
	.passthrough();
