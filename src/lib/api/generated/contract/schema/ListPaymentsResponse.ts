/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ListPaymentsResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PaymentDto } from './PaymentDto';

export const ListPaymentsResponse = /*#__PURE__*/ z
	.object({ has_more: /*#__PURE__*/ z.boolean(), payments: /*#__PURE__*/ z.array(PaymentDto) })
	.passthrough();
