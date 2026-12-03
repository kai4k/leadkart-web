import { expect, expectClean, signedInAsOwnPerson, test } from './helpers.ts';
import { COMPANY, dockApps, enterCompany, exitCompany, hydrated } from './flows.ts';

/**
 * LeadKart staff acting inside a company (CLAUDE.md rule 10): the choice lives in the `lk_op_tenant` cookie, never in
 * the address bar. Acme Pharma is read, never changed. This file's person is the Super Admin (people.ts `FILE_PERSON`
 * says why: the scoped dock it checks is the one only a super user has).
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
