/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreateUnverifiedContactResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { ContactDetailDto } from './ContactDetailDto';
import { CreateUnverifiedContactWarnings } from './CreateUnverifiedContactWarnings';

export const CreateUnverifiedContactResponse = /*#__PURE__*/ ContactDetailDto.and(
	CreateUnverifiedContactWarnings
);
