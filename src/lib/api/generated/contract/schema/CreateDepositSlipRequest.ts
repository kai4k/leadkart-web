/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreateDepositSlipRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CreateDepositSlipRequest = /*#__PURE__*/ z
	.object({ bank_account_id: z.string().uuid(), cheque_ids: z.array(z.string().uuid()).min(1) })
	.passthrough();
