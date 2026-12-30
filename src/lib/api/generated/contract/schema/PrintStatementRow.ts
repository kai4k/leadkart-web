/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PrintStatementRow` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PrintBalance } from './PrintBalance';

export const PrintStatementRow = /*#__PURE__*/ z
	.object({
		number: /*#__PURE__*/ z.string(),
		narration: /*#__PURE__*/ z.string(),
		debit_paise: /*#__PURE__*/ z.number().int(),
		credit_paise: /*#__PURE__*/ z.number().int(),
		applied_paise: /*#__PURE__*/ z.number().int(),
		balance_paise: /*#__PURE__*/ z.number().int(),
		on: /*#__PURE__*/ z.string(),
		running: PrintBalance
	})
	.passthrough();
