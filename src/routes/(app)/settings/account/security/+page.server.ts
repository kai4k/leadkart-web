/**
 * /settings/account/security — one form action.
 *
 * `?/changePassword` — POST /v1/auth/change-password (authenticated;
 *                       server verifies current_password per security.md).
 *                       On success the session ends everywhere and the
 *                       person signs in again (redirect to /signin).
 *
 * The sign-in email is not changed here: a member asks for the change (a request their admin, or LeadKart staff for
 * an owner, decides in Approvals; ADR 0078), which the page makes through the API client. Calls Go directly via
 * goFetch (cookie → Bearer).
 */
import { redirect } from '@sveltejs/kit';
import { changePasswordViaGo } from '#lib/server/auth-errors.ts';
import { authoriseSelfService, failForm } from '#lib/server/form-action.ts';
import type { Actions } from './$types';

export const actions: Actions = {
	changePassword: async (event) => {
		const formData = await event.request.formData();
		// Own account, no permission; bound to the page of the person the browser holds now. No values
		// are kept: never a password.
		const refused = await authoriseSelfService(event, formData, {});
		if (refused) return refused;
		const { cookies } = event;
		const result = await changePasswordViaGo(cookies, {
			current: (formData.get('current_password') ?? '').toString(),
			next: (formData.get('new_password') ?? '').toString(),
			confirm: (formData.get('confirm_password') ?? '').toString()
		});
		if (!result.ok) {
			return failForm(result.status, result.parts, { which: 'changePassword' as const });
		}
		// Go revoked every session of the person; the session here is over (cookies cleared, notice
		// set by `changePasswordViaGo`): the person signs in again with the new password.
		redirect(303, '/signin');
	}
};
