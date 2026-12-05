/**
 * Requests to change a member's sign-in email (ADR 0078), derived from the generated contract
 * (leadkart-go/api/openapi.yaml via `npm run openapi:codegen`); nothing here restates a generated shape.
 *
 * LeadKart sends no email, so an address changes only by an admin's edit or by one of these requests: the member
 * asks (a new address and a reason), their company admin decides it, or LeadKart staff when nobody above the member
 * in the company can (the owner, a super-admin member, a person who belongs to another company too).
 */
import type { z } from 'zod';
import {
	CreateEmailChangeRequestRequest,
	EmailChangeRequestDto,
	ListEmailChangeRequestsResponse
} from '#lib/api/generated/contract/email-change-requests.ts';
import { formEmailField, reasonField } from '#lib/api/request-schema.ts';

export const emailChangeRequestSchema = EmailChangeRequestDto;
export type EmailChangeRequest = z.output<typeof emailChangeRequestSchema>;
export type EmailChangeState = EmailChangeRequest['state'];
/** Who decides the request: the member's company admin, or LeadKart staff. */
export type EmailChangeApprover = EmailChangeRequest['approver'];

export const listEmailChangeRequestsSchema = ListEmailChangeRequestsResponse;

/** The member's own request: the new address (the shared email rule) and why (1 to 500 characters). */
export const requestEmailChangeSchema = CreateEmailChangeRequestRequest.extend({
	new_email: formEmailField,
	reason: reasonField
});
export type RequestEmailChange = z.output<typeof requestEmailChangeSchema>;

/** The two lists of Go: the caller's own, and what the caller may decide. */
export type EmailChangeRole = 'requester' | 'approver';
