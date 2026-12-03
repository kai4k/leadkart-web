/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The schemas of the `users` operations of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import {
	ErrorResponse,
	GrantedOverrideDto,
	UserDto,
	UserHandoverDto,
	UserPermissionOverridesDto
} from './common';

export const ListUsersResponse = /*#__PURE__*/ z
	.object({
		users: z.array(UserDto),
		has_more: z.boolean(),
		next_cursor: z.string().optional(),
		status_counts: z
			.object({ active: z.number().int(), inactive: z.number().int() })
			.passthrough()
			.optional()
	})
	.passthrough();
export const CreateUserRequest = /*#__PURE__*/ z
	.object({
		email: z.string().email(),
		password: z.string().min(8),
		first_name: z.string(),
		last_name: z.string(),
		manager_id: z.string().uuid().optional(),
		manager_reason: z.string().max(500).optional()
	})
	.passthrough();
export const CreateUserResponse = /*#__PURE__*/ UserDto.and(
	z.object({ person_existed: z.boolean() }).passthrough()
);
export const MemberHitDto = /*#__PURE__*/ z
	.object({
		membership_id: z.string().uuid(),
		display_name: z.string(),
		designation: z.string().optional()
	})
	.passthrough();
export const SearchMembersResponse = /*#__PURE__*/ z
	.object({ members: z.array(MemberHitDto) })
	.passthrough();
export const MemberNamesResponse = /*#__PURE__*/ z
	.object({
		names: z.array(
			z
				.object({ id: z.string().uuid(), display_name: z.string(), is_active: z.boolean() })
				.passthrough()
		)
	})
	.passthrough();
export const ReportingChangeDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		previous_manager_id: z.string().uuid().optional(),
		manager_id: z.string().uuid().optional(),
		changed_by: z.string().uuid().optional(),
		by_support: z.boolean(),
		reason: z.string().optional(),
		batch_id: z.string().uuid().optional(),
		changed_at: z.string().datetime({ offset: true })
	})
	.passthrough();
export const ListReportingHistoryResponse = /*#__PURE__*/ z
	.object({
		changes: z.array(ReportingChangeDto),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
export const UpdateUserProfileRequest = /*#__PURE__*/ z
	.object({
		designation: z.string().max(120),
		department: z.string().max(120),
		status_message: z.string().max(280)
	})
	.passthrough();
export const HandoverPreviewDto = /*#__PURE__*/ z
	.object({
		effective_manager: z.string().uuid().optional(),
		work_manager: z.string().uuid().optional(),
		direct_reports: z.number().int(),
		pending_requests_raised: z.number().int(),
		requests_waiting_on_them: z.number().int(),
		auto_candidates: z.number().int()
	})
	.passthrough();
export const HandoverRequestDto = /*#__PURE__*/ z
	.object({
		work: z
			.object({ to: z.enum(['manager', 'member', 'auto']), membership_id: z.string().uuid() })
			.partial()
			.passthrough(),
		reports_to_membership_id: z.string().uuid().optional()
	})
	.passthrough();
export const DeactivateUserRequest = /*#__PURE__*/ z
	.object({ reason: z.string().min(1).max(500), handover: HandoverRequestDto.optional() })
	.passthrough();
export const AssignUserRoleRequest = /*#__PURE__*/ z
	.object({ role_id: z.string().uuid() })
	.passthrough();
export const ReplaceUserPermissionOverridesRequest = /*#__PURE__*/ z
	.object({
		granted: z.array(z.string()),
		revoked: z.array(z.string()),
		overrides_version: z.string().min(1)
	})
	.passthrough();
export const AssignUserManagerRequest = /*#__PURE__*/ z
	.object({ manager_id: z.string().uuid(), reason: z.string().max(500).optional() })
	.passthrough();
export const TransferReportsRequest = /*#__PURE__*/ z
	.object({ manager_id: z.string().uuid().optional(), reason: z.string().min(1) })
	.passthrough();
export const TransferReportsResponse = /*#__PURE__*/ z
	.object({
		moved: z.array(z.string().uuid()),
		skipped: z.array(
			z
				.object({
					user_id: z.string().uuid(),
					code: z.enum(['manager_not_eligible', 'insufficient_rank', 'forbidden'])
				})
				.passthrough()
		)
	})
	.passthrough();

export { ErrorResponse, GrantedOverrideDto, UserDto, UserHandoverDto, UserPermissionOverridesDto };
