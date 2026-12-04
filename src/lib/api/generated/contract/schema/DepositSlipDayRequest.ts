/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `DepositSlipDayRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const DepositSlipDayRequest = /*#__PURE__*/ z
	.object({
		deposit_on: z.string(),
		cleared_on: z.string(),
		except_cheque_ids: z.array(z.string().uuid())
	})
	.partial()
	.passthrough();
