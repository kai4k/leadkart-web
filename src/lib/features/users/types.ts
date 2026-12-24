import type { z } from 'zod';
import type {
	listUsersResponseSchema,
	createUserRequestSchema,
	createUserResponseSchema,
	markUserLeftRequestSchema,
	activateUsersRequestSchema,
	activateUsersResponseSchema,
	assignUserRoleRequestSchema,
	replacePermissionOverridesRequestSchema,
	assignManagerRequestSchema,
	transferReportsRequestSchema,
	transferReportsResponseSchema,
	handoverPreviewSchema,
	bulkImportUserRowSchema,
	memberMobileFormSchema,
	updateMemberProfileRequestSchema,
	setEmploymentRequestSchema
} from './schemas';

import type { UserDto } from '#lib/features/auth/types.ts';

export type { UserDto };

export type ListUsersResponse = z.output<typeof listUsersResponseSchema>;
export type CreateUserRequest = z.output<typeof createUserRequestSchema>;
export type CreateUserResponse = z.output<typeof createUserResponseSchema>;
export type MarkUserLeftRequest = z.output<typeof markUserLeftRequestSchema>;
export type ActivateUsersRequest = z.input<typeof activateUsersRequestSchema>;
export type ActivateUsersResponse = z.output<typeof activateUsersResponseSchema>;
/** One member an activation brought back: named by Go, with this company's temporary password. */
export type ActivatedUserDto = ActivateUsersResponse['activated'][number];
/** A named member an activation left as they were, and why (`code`). */
export type SkippedUserDto = ActivateUsersResponse['skipped'][number];
export type AssignUserRoleRequest = z.output<typeof assignUserRoleRequestSchema>;
export type ReplacePermissionOverridesRequest = z.output<
	typeof replacePermissionOverridesRequestSchema
>;
export type AssignManagerRequest = z.output<typeof assignManagerRequestSchema>;
export type TransferReportsRequest = z.input<typeof transferReportsRequestSchema>;
export type TransferReportsResult = z.output<typeof transferReportsResponseSchema>;
export type HandoverPreview = z.output<typeof handoverPreviewSchema>;
/** A member's profile as `PATCH /v1/users/{id}/profile` replaces it: the three texts as read, and the mobile (lane OW). */
export type UpdateMemberProfileRequest = z.output<typeof updateMemberProfileRequestSchema>;
/** What a profile write re-sends as read (Go replaces the profile whole): the member and their three texts. */
export type MemberProfile = Pick<
	UserDto,
	'membership_id' | 'designation' | 'department' | 'status_message'
>;
export type SetEmploymentRequest = z.output<typeof setEmploymentRequestSchema>;
/** The employment form: `''` clears a field. */
export type EmploymentType = Exclude<SetEmploymentRequest['employment_type'], ''>;
/** The admin's mobile form: blank clears the member's number. */
export type MemberMobileForm = z.output<typeof memberMobileFormSchema>;
/** One row of a team import as Go takes it (`POST /v1/users/bulk`). */
export type BulkImportUserRow = z.input<typeof bulkImportUserRowSchema>;
export type { RoleDto } from '#lib/features/roles/types.ts';

/** Which members `GET /v1/users` lists: Go's `?status=` (active is its default). */
export type UserStatusFilter = 'active' | 'inactive' | 'left' | 'all';

/** What a page that draws a leaver's handover (leads, tasks) is told: whom, and which kinds the caller may move. */
export interface MemberHandover {
	membershipId: string;
	name: string;
	leads: boolean;
	tasks: boolean;
}

/**
 * Go's directory filters (ADR 0076 G4d), combined with each other and with `status`: `reports_to` = direct reports
 * of that member, `manager=none` = no manager, `manager=left` = reports to a member who has left, `role` = a role id,
 * `import_id` = the members one bulk import created.
 */
export interface UserFilters {
	/** Go's search over name, email, designation and department (2 to 100 characters). */
	q?: string;
	reports_to?: string;
	manager?: 'none' | 'left';
	role?: string;
	/** Only the members one bulk import created (its `import_id`). */
	import_id?: string;
	department?: string;
	employment_type?: EmploymentType;
	/** `<key>:<dir>`, one of Go's offered sorts; absent = newest first. */
	sort?: string;
}
