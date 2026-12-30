/**
 * Zod schemas for the tenant user-management feature. Parses every
 * backend response at the gateway boundary per CLAUDE.md.
 *
 * UserDto + listUsersResponseSchema reuse the shapes already declared
 * in `lib/features/auth/schemas.ts` (slice 1) — the backend uses the
 * same DTO for both /v1/users (list) and /v1/users/{id} (detail) and
 * for the caller's own profile.
 */
import { z } from 'zod';
import {
	ActivateUsersRequest,
	ActivateUsersResponse,
	AssignUserManagerRequest,
	AssignUserRoleRequest,
	BulkImportUserRow,
	CreateUserRequest,
	CreateUserResponse,
	MarkUserLeftRequest,
	HandoverPreviewDto,
	ListReportingHistoryResponse,
	ListUsersResponse,
	MemberNamesResponse,
	ReplaceUserPermissionOverridesRequest,
	type ReportingChangeDto,
	SearchMembersResponse,
	TransferReportsRequest,
	TransferReportsResponse,
	SetEmploymentRequest,
	UpdateUserProfileRequest
} from '#lib/api/generated/contract/users.ts';
import {
	formEmailField,
	newPasswordField,
	optionalMobileField,
	optionalReasonField,
	personNameField,
	reasonField
} from '#lib/api/form-field-rules.ts';
import { userDtoSchema } from '#lib/features/auth/schemas.ts';

export { userDtoSchema };

/** One row of a team import (`POST /v1/users/bulk`), as the browser sends it. */
export const bulkImportUserRowSchema = BulkImportUserRow;

export const listUsersResponseSchema = ListUsersResponse.extend({ users: z.array(userDtoSchema) });

/** GET /v1/users/search — the member picker: `membership_id`, `display_name`, `designation`, `status` (active or inactive). */
export const searchMembersResponseSchema = SearchMembersResponse;
export type SearchMembersResponseDto = z.output<typeof searchMembersResponseSchema>;

/** GET /v1/users/names: `{ id, display_name, status }` only, for attribution (a member who left still resolves). */
export const memberNamesResponseSchema = MemberNamesResponse;
export type MemberName = z.output<typeof memberNamesResponseSchema>['names'][number];

/** GET /v1/users/{id}/reporting-history: every manager change, newest first (ADR 0076 L12). */
export const reportingHistoryResponseSchema = ListReportingHistoryResponse;
export type ReportingChange = z.output<typeof ReportingChangeDto>;

export const createUserRequestSchema = CreateUserRequest.extend({
	email: formEmailField,
	first_name: personNameField,
	last_name: personNameField,
	password: newPasswordField,
	// "Reports to" (ADR 0076 G4d): the form's empty choice is '' (no manager); the gateway leaves a blank one out
	manager_id: z.union([z.literal(''), z.string().uuid()]).optional(),
	manager_reason: optionalReasonField.optional(),
	// lane OW: blank is none (the gateway leaves it out); set on create, it is admin-set
	mobile: optionalMobileField.optional()
}).strict();

/** A creator who may not read users (`identity.users.view`) gets 201 with only the membership id. */
const createUserIdOnlySchema = z.object({ id: z.string().uuid() });

/** The member as GET returns it, or `{ id }` (a 204 is `null` before it gets here). */
export const createUserResponseSchema = z.union([CreateUserResponse, createUserIdOnlySchema]);

/** `PATCH /v1/users/{id}/profile`: a full replace (Go's `UpdateUserProfileRequest`); the mobile is optional. */
export const updateMemberProfileRequestSchema = UpdateUserProfileRequest;

/**
 * An admin sets a member's mobile (lane OW: only an admin-set number assigns the customers waiting for it): blank clears
 * it, else an Indian mobile as Go stores it.
 */
export const memberMobileFormSchema = z.object({ mobile: optionalMobileField }).strict();

/** `PUT /v1/users/{id}/employment-details`: `''` clears a field. */
export const setEmploymentRequestSchema = SetEmploymentRequest.strict();

export const markUserLeftRequestSchema = MarkUserLeftRequest.extend({
	reason: reasonField
}).strict();

/** POST /v1/users/activations: the chosen members, or every switched-off one; what was activated, skipped and left. */
export const activateUsersRequestSchema = ActivateUsersRequest;
export const activateUsersResponseSchema = ActivateUsersResponse;

/** GET /v1/users/{id}/handover-previews: what marking the member as left would do (ADR 0077). */
export const handoverPreviewSchema = HandoverPreviewDto;

export const assignUserRoleRequestSchema = AssignUserRoleRequest.strict();

export const replacePermissionOverridesRequestSchema = ReplaceUserPermissionOverridesRequest.extend(
	{
		granted: z.array(z.string()),
		revoked: z.array(z.string())
	}
).strict();

export const assignManagerRequestSchema = AssignUserManagerRequest.strict();

/**
 * `POST /v1/users/{userId}/reports/transfer` (ADR 0076 L8): move every direct report of a leaver. Without
 * `manager_id` Go uses the leaver's effective manager (the nearest ACTIVE member above them).
 */
export const transferReportsRequestSchema = TransferReportsRequest.extend({
	reason: reasonField
}).strict();

/** Who moved and who did not (`skipped[].code`: `manager_not_eligible`, `insufficient_rank`, `forbidden`). */
export const transferReportsResponseSchema = TransferReportsResponse;
