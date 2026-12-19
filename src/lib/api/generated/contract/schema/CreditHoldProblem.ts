/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreditHoldProblem` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ErrorResponse } from './ErrorResponse';

export const CreditHoldProblem = /*#__PURE__*/ ErrorResponse.and(
	/*#__PURE__*/ z
		.object({
			reasons: /*#__PURE__*/ z
				.array(/*#__PURE__*/ z.enum(['over_limit', 'overdue', 'on_hold']))
				.min(1),
			exposure_paise: /*#__PURE__*/ z.number().int(),
			limit_paise: /*#__PURE__*/ z.number().int().gte(0),
			credit_to_apply_paise: /*#__PURE__*/ z.number().int().gte(0),
			required_paise: /*#__PURE__*/ z.number().int().gte(1),
			paid_paise: /*#__PURE__*/ z.number().int().gte(0)
		})
		.partial()
		.passthrough()
);
