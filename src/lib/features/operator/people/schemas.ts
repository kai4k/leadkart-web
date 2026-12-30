/**
 * Zod schemas for operator-side Person management.
 *
 * PersonDto mirrors the leadkart-go `identity/ports/dto.go` PersonDto
 * field-for-field. All request schemas are `.strict()` so extra keys
 * thrown at the boundary are caught before they reach the server.
 *
 * `userDtoSchema` is reused from the auth feature — UserDto models a
 * Membership and is the same shape whether fetched from the auth
 * context or from the platform persons/memberships endpoint.
 */
import { z } from 'zod';
import {
	GlobalSuspendPersonRequest,
	ListPersonMembershipsResponse,
	PersonDto,
	PlatformResetPasswordRequest
} from '#lib/api/generated/contract/platform.ts';
import { reasonField } from '#lib/api/form-field-rules.ts';
import { userDtoSchema } from '#lib/features/auth/schemas.ts';

/** The suspension reason is omitzero in Go; an absent value is read as ''. */
export const personDtoSchema = PersonDto.extend({
	global_suspension_reason: z.string().default('')
});

export const listPersonMembershipsResponseSchema = ListPersonMembershipsResponse.extend({
	memberships: z.array(userDtoSchema)
});

export const globalSuspendRequestSchema = GlobalSuspendPersonRequest.extend({
	reason: reasonField
}).strict();

/** LeadKart staff's password reset: the memberships whose login gets it (none: every current one). */
export const resetPasswordRequestSchema = PlatformResetPasswordRequest.strict();
