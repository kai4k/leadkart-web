/**
 * Gateway for an admin's account recovery (ADR 0078). The same two calls exist on a company's members
 * (`/v1/users`) and on LeadKart staff's persons (the platform person routes); the owning feature names its base
 * (the Team app's gateway, the People app's), so the call and its answer are written once.
 *
 * Neither call is idempotent-replayed by the web and neither answer is logged: the reset answers a random temporary
 * password ONCE (Go sends `Cache-Control: no-store`; the BFF keeps it so end to end).
 */
import type { z } from 'zod';
import { api } from '#lib/api/client.ts';
import { seg } from '#lib/utils/path-segment.ts';
import { temporaryPasswordSchema, type TemporaryPassword } from './schemas';

/** Change the sign-in email: the account as `GET` returns it, or `null` on 204 (the caller may not read it). */
export function changeEmail<S extends z.ZodType>(
	base: string,
	id: string,
	email: string,
	schema: S
): Promise<z.output<S> | null> {
	return api.putResource(`${base}/${seg(id)}/email`, { email }, schema);
}

/** Reset the password: the temporary password, answered once. */
export function resetPassword(base: string, id: string): Promise<TemporaryPassword> {
	return api.postJson(`${base}/${seg(id)}/password-resets`, {}, temporaryPasswordSchema);
}
