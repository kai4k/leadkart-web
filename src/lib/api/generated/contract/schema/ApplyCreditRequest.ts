/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ApplyCreditRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ApplicationLineDto } from './ApplicationLineDto';

export const ApplyCreditRequest = /*#__PURE__*/ z
	.object({
		party_id: /*#__PURE__*/ z.string().uuid(),
		source_kind: /*#__PURE__*/ z.enum(['receipt', 'opening', 'invoice']),
		source_id: /*#__PURE__*/ z.string().uuid(),
		applied_on: /*#__PURE__*/ z.string().optional(),
		applications: /*#__PURE__*/ z.array(ApplicationLineDto).min(1).max(100)
	})
	.passthrough();
