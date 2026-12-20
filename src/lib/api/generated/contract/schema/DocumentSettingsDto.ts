/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `DocumentSettingsDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { DocumentSettingsFields } from './DocumentSettingsFields';
import { PrintBankAccountDto } from './PrintBankAccountDto';

export const DocumentSettingsDto = /*#__PURE__*/ DocumentSettingsFields.and(
	/*#__PURE__*/ z
		.object({
			print_bank_account: /*#__PURE__*/ PrintBankAccountDto.optional(),
			version: /*#__PURE__*/ z.number().int()
		})
		.passthrough()
);
