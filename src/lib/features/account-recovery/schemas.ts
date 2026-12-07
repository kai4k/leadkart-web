/**
 * What an admin sends and reads when they recover someone's account (ADR 0078), derived from the generated contract.
 * LeadKart sends no email: an admin edits the sign-in address, or resets the password and hands the temporary one over
 * by phone. The same two actions exist for a company admin (`/v1/users/{id}/...`) and for LeadKart staff
 * (`/v1/platform/persons/{id}/...`), so the shapes live here once.
 */
import type { z } from 'zod';
import {
	ChangeUserEmailRequest,
	ReactivateUserResponse,
	TemporaryPasswordResponse
} from '#lib/api/generated/contract/users.ts';
import { formEmailField } from '#lib/api/request-schema.ts';

/** The answer of a reset: the temporary password, once; the person must change it at the next sign-in. */
export const temporaryPasswordSchema = TemporaryPasswordResponse;
export type TemporaryPassword = z.output<typeof temporaryPasswordSchema>;

/**
 * The answer of bringing a leaver back (ADR 0079): a fresh temporary password, once, or none when the person is Active
 * in another company (`person_existed`: they keep the sign-in they have).
 */
export const reactivateUserResponseSchema = ReactivateUserResponse;
export type ReactivateUserAnswer = z.output<typeof reactivateUserResponseSchema>;

/** The form: the new sign-in address (the shared email rule; Go has the last word, `email_taken` / `email_same`). */
export const changeEmailSchema = ChangeUserEmailRequest.extend({ email: formEmailField });
export type ChangeEmail = z.output<typeof changeEmailSchema>;
