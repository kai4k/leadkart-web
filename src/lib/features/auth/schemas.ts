import { z } from 'zod';
import { CapabilitiesDto } from '#lib/api/generated/contract/capabilities.ts';
import {
	ChangePasswordRequest,
	CompanyChoiceListResponse,
	type CompanyOptionDto,
	ErrorResponse,
	LoginRequest,
	MeMfaResponse,
	MfaEnrolmentConfirmationResponse,
	MfaSecretResponse,
	RecoveryCodesResponse,
	SwitchCompanyRequest
} from '#lib/api/generated/contract/auth.ts';
import {
	ListSessionsResponse,
	RevokeAllSessionsResponse,
	SessionDto
} from '#lib/api/generated/contract/sessions.ts';
import { UpdateUserProfileRequest, UserDto } from '#lib/api/generated/contract/users.ts';
import {
	currentPasswordField,
	lookupEmailField,
	newPasswordField,
	optionalMobileField
} from '#lib/api/form-field-rules.ts';

/**
 * CapabilitiesDto — GET /v1/auth/me/capabilities, straight from the generated
 * contract. `email` / `first_name` / `last_name` are omitzero in Go
 * (me_http.go), so they are optional here: a missing name never signs the
 * user out. `effective_permissions` is what the web authorises on
 * (capabilities.ts `can`); `rank` / `tier` are Go's seniority, presentation only.
 */
export const capabilitiesSchema = CapabilitiesDto;

/**
 * Auth feature Zod schemas — each response schema IS the generated one,
 * `.extend`ed only where the web needs a default. Used for both client-side
 * form validation AND runtime API response validation.
 *
 * Accounts are admin-managed (ADR 0078): no self-serve registration, no email-link reset or
 * email change.
 */

export const loginRequestSchema = LoginRequest.pick({ email: true, password: true }).extend({
	email: lookupEmailField,
	password: currentPasswordField()
});

/**
 * ADR 0079 (BFF_API_CHANGES 5m part 2): the login's `403 company_choice_required` body, with the two extensions the
 * BFF needs present: Go's opaque choice token and its expiry. The companies it also lists are read again by the picker
 * (`/v1/auth/login/companies`), so nothing but the token is kept.
 */
export const companyChoiceRequiredSchema = ErrorResponse.pick({
	company_choice_token: true,
	expires_at: true
}).required();

/**
 * The login's `403 mfa_required` / `mfa_enrolment_required` body: Go's opaque challenge token and its expiry.
 */
export const mfaChallengeSchema = ErrorResponse.pick({
	mfa_token: true,
	expires_at: true
}).required();

/** `POST /v1/auth/login/mfa/enrolment`: the secret to type or scan. */
export const mfaSecretSchema = MfaSecretResponse;

/** `POST .../mfa/enrolment/confirmation`: the codes, and the session or the company choice. The BFF consumes it. */
export const mfaEnrolmentConfirmationSchema = MfaEnrolmentConfirmationResponse;

/** `GET /v1/auth/me/mfa`: the caller's own second factor. */
export const mfaStatusSchema = MeMfaResponse;

/** The ten codes of a confirmed authenticator or a new set. Strict: an answer carrying a token is refused. */
export const recoveryCodesSchema = RecoveryCodesResponse.strict();

/** `POST /v1/auth/login/companies`: the offered companies still open (may be empty) and the token's expiry. */
export const companyChoiceListSchema = CompanyChoiceListResponse;

/** The picker's one field (the choice and the switch both post it): one of the caller's memberships. */
export const companyChoiceFormSchema = SwitchCompanyRequest.pick({ membership_id: true });

/** One company the picker offers: what it shows and what it posts, nothing more reaches the page. */
export type CompanyOption = Pick<
	z.output<typeof CompanyOptionDto>,
	'membership_id' | 'company_name'
>;

/**
 * Change password (authenticated). Length floor mirrors the generated
 * ChangePasswordRequest (min 12); "new must differ from current" is
 * enforced server-side.
 */
export const changePasswordSchema = ChangePasswordRequest.extend({
	current_password: currentPasswordField('auth.errors.currentPasswordRequired'),
	new_password: newPasswordField
});

/**
 * UserDto — GET /v1/users/:membership_id. The profile strings are omitzero in
 * Go, so an absent value is read as ''.
 */
export const userDtoSchema = UserDto.extend({
	designation: z.string().default(''),
	department: z.string().default(''),
	status_message: z.string().default('')
});

export const sessionDtoSchema = SessionDto;
export const listSessionsResponseSchema = ListSessionsResponse;
export const revokeOtherSessionsResponseSchema = RevokeAllSessionsResponse;

/**
 * UpdateProfileRequest — strict so extra fields (first_name, email) are
 * caught at the gateway boundary. The three text fields are required by the
 * form; the mobile (lane OW) is optional: absent keeps it, blank clears it.
 */
export const updateProfileRequestSchema = UpdateUserProfileRequest.extend({
	designation: z.string().max(120, 'form.tooLong'),
	department: z.string().max(120, 'form.tooLong'),
	status_message: z.string().max(280, 'form.tooLong'),
	mobile: optionalMobileField.optional()
}).strict();
