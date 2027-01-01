import { answered, asRecord, goApi, retryOptions } from './api.ts';
import { cleanup } from './diagnostics.ts';
import { hasSecondFactor, signInToGo, signOutOfGo, type Connect } from './enrolment.ts';
import { expect, expectClean, liveApi, signedInAsOwnPerson, test } from './live-spec-actions.ts';
import {
	COMPANY,
	confirmItsYou,
	dockApps,
	enterCompany,
	exitCompany,
	hydrated,
	scopeFingerprint
} from './flows.ts';
import { newPassword, staffEmail } from './people.ts';
import { UserDto } from '../../src/lib/api/generated/openapi-zod.ts';

/**
 * LeadKart staff acting inside a company (CLAUDE.md rule 10): the choice lives in the `lk_op_tenant` cookie, never in
 * the address bar. Acme Pharma is read, never changed. This file's person is the Super Admin (people.ts `FILE_PERSON`
 * says why: the scoped dock it checks is the one only a super user has). That is also why the two-step reset of a
 * staff member is checked here: Go lets only a super user reset a staff member's factor, and only staff hold one.
 */
signedInAsOwnPerson(import.meta.filename);

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const SCOPE_PAGES = ['profile', 'members', 'roles', 'activity', 'settings'] as const;

test('enter a company: scoped dock, banner, no slug or id in the address bar; leave: the dock returns', async ({
	page,
	context,
	diag
}) => {
	await page.goto('/operator/tenants');
	await hydrated(page);
	const before = await dockApps(page);
	expect(before).toEqual(
		expect.arrayContaining(['home', 'companies', 'team', 'people', 'settings'])
	);
	await expect(page.getByRole('region', { name: 'Tenant context' })).toHaveCount(0);

	await enterCompany(page);

	// the banner names the company and offers the way out
	const banner = page.getByRole('region', { name: 'Tenant context' });
	await expect(banner).toContainText(`You are acting in ${COMPANY}`);
	await expect(banner.getByRole('button', { name: 'Exit context' })).toBeVisible();

	// inside a company the dock is the company's work (Home, Leads, Orders, Stock) plus Companies: no Team, People or Settings
	const scoped = await dockApps(page);
	expect(scoped).not.toEqual(before);
	expect(scoped).toEqual(['home', 'leads', 'orders', 'payments', 'stock', 'companies']);

	// the company is in an httpOnly cookie, not the URL: not on any of the scope's pages
	const cookie = (await context.cookies()).find((c) => c.name === 'lk_op_tenant');
	expect(cookie?.httpOnly, 'lk_op_tenant is an httpOnly cookie').toBe(true);
	for (const name of SCOPE_PAGES) {
		await page
			.getByRole('navigation', { name: 'Tenant sections' })
			.getByRole('link', { name: new RegExp(`^${name}$`, 'i') })
			.click();
		await page.waitForURL(new RegExp(`/operator/scope/${name}$`));
		const { pathname, search, hash } = new URL(page.url());
		expect(`${pathname}${search}${hash}`, `address bar on ${name}`).not.toMatch(UUID);
		expect(`${pathname}${search}${hash}`.toLowerCase()).not.toContain('acme');
		await expect(page.getByRole('heading', { level: 1, name: COMPANY })).toBeVisible();
	}

	await exitCompany(page);
	await expect(page.getByRole('region', { name: 'Tenant context' })).toHaveCount(0);
	await hydrated(page);
	expect(await dockApps(page)).toEqual(before);
	expect((await context.cookies()).some((c) => c.name === 'lk_op_tenant')).toBe(false);
	expectClean(diag);
});

test("reset a staff member's two-step sign-in: the operator's own code is asked when the step-up lapsed", async ({
	page,
	diag
}) => {
	await page.goto('/settings/users');
	await hydrated(page);
	const app = liveApi(page, await scopeFingerprint(page, '/settings/users'));
	// a throwaway person of the platform company (the setup's leftover sweep knows the email shape)
	const email = staffEmail('mfa-target');
	const password = newPassword();
	const created = asRecord(
		(
			await answered(
				app,
				'POST',
				'/api/v1/users',
				{ email, password, first_name: 'Live', last_name: 'Reset target' },
				retryOptions()
			)
		).body
	);
	const membershipId = UserDto.shape.membership_id.parse(created.membership_id);
	try {
		// their first sign-in at Go enrols the factor the reset takes away
		const connect: Connect = (token) =>
			goApi(process.env.LIVE_GO_API_URL ?? 'http://localhost:8080', token);
		await signOutOfGo(connect, await signInToGo(connect, email, password));
		expect(hasSecondFactor(email), 'Go asks two-step sign-in of staff').toBe(true);

		await page.goto('/operator/persons');
		await hydrated(page);
		await page.getByRole('searchbox', { name: /search people/i }).fill(email);
		await page.getByRole('button', { name: /Live Reset target/ }).click();
		const reset = page.getByRole('button', { name: 'Reset two-step sign-in' });
		await reset.click();
		const dialog = page.getByRole('alertdialog', { name: 'Reset two-step sign-in' });
		await dialog.getByRole('textbox', { name: /reason/i }).fill('live suite: lost phone');
		const confirm = dialog.getByRole('button', { name: 'Reset two-step sign-in' });
		await confirm.click();
		const done = page.getByText('Two-step sign-in reset', { exact: true });
		await confirmItsYou(page, confirm, done);
		await expect(done).toBeVisible();
		await expect(dialog).toBeHidden();
		// Go answered the person without a factor: nothing left to reset
		await expect(reset).toHaveCount(0);
		// the refusal that asks for the code is a 403 the console records
		expectClean(diag, {
			allow4xx: [
				{ method: 'POST', path: /\/api\/v1\/platform\/persons\/[^/]+\/mfa-resets/, status: 403 }
			]
		});
	} finally {
		await cleanup(`the reset target ${email}`, () =>
			answered(
				app,
				'POST',
				`/api/v1/users/${membershipId}/switch-offs`,
				{ reason: 'live suite: end of test' },
				retryOptions()
			)
		);
	}
});
