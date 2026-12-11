import { asRecord } from './api.ts';
import { expect, expectClean, liveApi, signedInAsOwnPerson, test } from './helpers.ts';
import { COMPANY, endImpersonation, impersonate, scopeFingerprint } from './flows.ts';
import { slugOf } from './company.ts';

/**
 * LeadKart staff impersonating a company (ADR 0045; the BFF holds the session's scoped token in `lk_imp`): the
 * operator acts AS the company, so a tenant read and a tenant write go out under the session's token and Go answers
 * them as the company, and End returns the operator to their own context. Acme Pharma's data is read, and the one
 * write marks the session's own notifications read (nothing of the company changes). This file's person is a staff
 * member who may open a session and nothing else across companies (people.ts `impersonation`).
 */
signedInAsOwnPerson(import.meta.filename);

test('impersonate a company: a read and a write as the company, the token never in the browser; End: the operator again', async ({
	page,
	context,
	diag
}) => {
	await impersonate(page);
	try {
		// the token is held by the BFF, in an httpOnly cookie; the banner names the company
		const held = (await context.cookies()).find((c) => /^(__Host-)?lk_imp$/.test(c.name));
		expect(held?.httpOnly, 'the session token is an httpOnly cookie').toBe(true);
		await expect(page.getByRole('region', { name: 'Impersonation session' })).toContainText(
			`Impersonating ${COMPANY}`
		);

		// the company's Team page: its own list read, with the context the page shows
		const api = liveApi(page, await scopeFingerprint(page, '/settings/users'));

		// a tenant read: Go answers the session's token as the company, and says it is a session
		const caps = await api('GET', '/api/v1/auth/me/capabilities');
		expect(caps.status).toBe(200);
		expect(asRecord(caps.body).tenant_slug).toBe(slugOf(COMPANY));
		expect(asRecord(asRecord(caps.body).impersonation).tenant_display_name).toBe(COMPANY);
		const members = await api('GET', '/api/v1/users?page_size=1');
		expect(members.status).toBe(200);

		// a tenant write, as the company
		const write = await api('POST', '/api/v1/notifications/read-all', {});
		expect(write.status).toBe(200);
	} finally {
		await endImpersonation(page);
	}

	await expect(page.getByRole('region', { name: 'Impersonation session' })).toHaveCount(0);
	expect((await context.cookies()).some((c) => /^(__Host-)?lk_imp$/.test(c.name))).toBe(false);
	expectClean(diag);
});
