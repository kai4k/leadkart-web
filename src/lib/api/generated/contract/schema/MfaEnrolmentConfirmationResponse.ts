/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `MfaEnrolmentConfirmationResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { CompanyChoiceDto } from './CompanyChoiceDto';
import { LoginResponse } from './LoginResponse';

export const MfaEnrolmentConfirmationResponse = /*#__PURE__*/ z
	.object({
		recovery_codes: /*#__PURE__*/ z
			.array(/*#__PURE__*/ z.string().regex(/^[a-z2-7]{5}-[a-z2-7]{5}$/))
			.min(10)
			.max(10),
		session: /*#__PURE__*/ LoginResponse.optional(),
		company_choice: /*#__PURE__*/ CompanyChoiceDto.optional()
	})
	.passthrough();
