/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreateUserResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { UserDto } from './UserDto';

export const CreateUserResponse = /*#__PURE__*/ UserDto.and(
	/*#__PURE__*/ z.object({ person_existed: /*#__PURE__*/ z.boolean() }).passthrough()
);
