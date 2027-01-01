/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreateUnverifiedContactResponse` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { ContactDetailDto } from './ContactDetailDto';
import { CreateUnverifiedContactWarnings } from './CreateUnverifiedContactWarnings';

export const CreateUnverifiedContactResponse = /*#__PURE__*/ ContactDetailDto.and(
	CreateUnverifiedContactWarnings
);
