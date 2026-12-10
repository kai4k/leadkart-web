/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `LeadCreditBalanceResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const LeadCreditBalanceResponse = /*#__PURE__*/ z
	.object({ tenant_id: /*#__PURE__*/ z.string().uuid(), balance: /*#__PURE__*/ z.number().int() })
	.passthrough();
