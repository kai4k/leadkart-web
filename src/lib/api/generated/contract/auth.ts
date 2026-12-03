/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The schemas of the `auth` operations of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ErrorResponse } from './common';

export const LoginRequest = /*#__PURE__*/ z
	.object({ email: z.string().email(), password: z.string(), device_label: z.string().optional() })
	.passthrough();
export const LoginResponse = /*#__PURE__*/ z
	.object({
		access_token: z.string(),
		refresh_token: z.string(),
		access_token_expires_at: z.string().datetime({ offset: true }),
		token_type: z.literal('Bearer'),
		must_change_password: z.boolean()
	})
	.passthrough();
export const RefreshRequest = /*#__PURE__*/ z.object({ refresh_token: z.string() }).passthrough();
export const LogoutRequest = /*#__PURE__*/ z
	.object({ refresh_token: z.string(), reason: z.string().optional() })
	.passthrough();
export const RequestPasswordResetRequest = /*#__PURE__*/ z
	.object({ email: z.string().email() })
	.passthrough();
export const ResetPasswordRequest = /*#__PURE__*/ z
	.object({ token: z.string(), new_password: z.string().min(8) })
	.passthrough();
export const ChangePasswordRequest = /*#__PURE__*/ z
	.object({ current_password: z.string(), new_password: z.string().min(8) })
	.passthrough();
export const RequestEmailChangeRequest = /*#__PURE__*/ z
	.object({ new_email: z.string().email() })
	.passthrough();
export const ConfirmEmailChangeRequest = /*#__PURE__*/ z
	.object({ token: z.string() })
	.passthrough();

export { ErrorResponse };
