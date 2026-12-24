/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `SchemeDetailDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { SchemeDto } from './SchemeDto';

export const SchemeDetailDto = /*#__PURE__*/ SchemeDto.and(
	/*#__PURE__*/ z
		.object({
			customers: /*#__PURE__*/ z.array(
				/*#__PURE__*/ z
					.object({ lead_id: /*#__PURE__*/ z.string().uuid(), name: /*#__PURE__*/ z.string() })
					.passthrough()
			),
			customers_hidden: /*#__PURE__*/ z.number().int()
		})
		.passthrough()
);
