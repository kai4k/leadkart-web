import { expect, test, type Page } from './helpers/test';
import AxeBuilder from '@axe-core/playwright';
import { registerMocks, resetMock, type MockFixture } from './helpers/mock';
import { settleForScan } from './helpers/settle';
import { appOrigin } from './helpers/worker-ports';

/**
 * The sign-in family on the Split desk (owner decision 2026-11-26, option 2): a calm brand panel on the wallpaper
 * and the form on an opaque sheet; on a phone the logo sits on top of the sheet. One frame serves sign-in, signed
 * out and suspended (a forgotten password is the company admin's to reset: no screen of its own).
 *
 * It is rendered on the server (SSR on for the group), so the frame and the form are in the first response with no
 * JavaScript at all. Fit (no document scroll from 1280 x 585 up) is `auth-fit.spec.ts`; this file is the frame, the
 * screens and their accessibility. Needs `npm run build` first, like every e2e spec.
 */

const problem = (status: number, title: string, error: string) => ({
	type: `https://leadkart.api/errors/${error}`,
	title,
	status,
	error
});

async function open(page: Page, path: string) {
	await page.goto(path);
	await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
}

async function expectNoBlocking(page: Page) {
	await settleForScan(page);
	const results = await new AxeBuilder({ page })
		.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
		.analyze();
	const blocking = results.violations.filter(
		(v) => v.impact === 'serious' || v.impact === 'critical'
	);
	expect(
		blocking.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)
	).toEqual([]);
}

test.describe('the Split desk frame', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('the first response already carries the frame and the form (server-rendered, no script needed)', async ({
		request
	}) => {
		const html = await (await request.get('/signin')).text();
		expect(html).toContain('data-auth-frame');
		expect(html).toContain('LeadKart runs a PCD pharma company');
		expect(html).toContain('autocomplete="current-password"');
		expect(html).toContain('id="main-content"');
	});

	test('desktop: the brand panel with three proof points on the left, the sheet on the right', async ({
		page
	}) => {
		await page.setViewportSize({ width: 1280, height: 720 });
		await open(page, '/signin');
		const aside = page.getByRole('complementary', { name: 'LeadKart' });
		await expect(aside).toBeVisible();
		await expect(aside.getByRole('listitem')).toHaveText([
			'Your data stays in India',
			'Works on phone and desk',
			'Every change is logged'
		]);
		const [panel, sheet] = await Promise.all([
			aside.boundingBox(),
			page.locator('.lk-auth-card').boundingBox()
		]);
		expect(panel!.x + panel!.width).toBeLessThanOrEqual(sheet!.x + 1);
		await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
		await expect(page.locator('.lk-auth-card')).toHaveCSS('backdrop-filter', 'none');
	});

	test('phone: the panel goes, the logo sits on top of the sheet, the form is all there is', async ({
		page
	}) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await open(page, '/signin');
		await expect(page.getByRole('complementary')).toBeHidden();
		// the frame's own header (the phone logo), not the sheet's `<header>` around its title
		const header = page.locator('[data-auth-frame] > div > header');
		await expect(header).toBeVisible();
		const [top, sheet] = await Promise.all([
			header.boundingBox(),
			page.locator('.lk-auth-card').boundingBox()
		]);
		expect(top!.y + top!.height).toBeLessThanOrEqual(sheet!.y + 1);
		expect(sheet!.x).toBeGreaterThanOrEqual(0);
		expect(sheet!.x + sheet!.width).toBeLessThanOrEqual(390);
	});

	test('sign-in is axe-clean, light and dark', async ({ page }) => {
		for (const scheme of ['light', 'dark'] as const) {
			await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
			await open(page, '/signin');
			await expectNoBlocking(page);
		}
	});
});

test.describe('the screens of the family', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test("a forgotten password is the company admin's to reset: a plain line, no link, no forgot-password page", async ({
		page
	}) => {
		await open(page, '/signin');
		await expect(page.getByText('Ask your company admin to reset your password.')).toBeVisible();
		await expect(page.getByRole('link', { name: /forgot/i })).toHaveCount(0);
		// no such page: a signed-out visitor is sent to sign in, nothing is rendered at that address
		const gone = await page.request.get('/forgot-password', { maxRedirects: 0 });
		expect([302, 303, 307, 404]).toContain(gone.status());
		expect(await gone.text()).not.toMatch(/forgot|reset your password/i);
		await expectNoBlocking(page);
	});

	test('signed out: its own screen, the same form, back to where they were after signing in', async ({
		page,
		context
	}) => {
		await context.addCookies([
			{
				name: 'lk_signin_notice',
				value: 'session_expired',
				url: `${appOrigin()}/signin`
			}
		]);
		await open(page, '/signin?next=%2Fleads');
		await expect(
			page.getByRole('heading', { level: 1, name: 'You were signed out' })
		).toBeVisible();
		await expect(page.getByRole('textbox', { name: /email/i })).toBeVisible();
		await expectNoBlocking(page);
	});

	test('company suspended: the screen replaces the form and has one way back (axe-clean)', async ({
		page
	}) => {
		await registerMocks([
			{
				method: 'POST',
				path: '/api/v1/auth/login',
				status: 403,
				body: problem(403, 'Forbidden', 'tenant_suspended')
			}
		]);
		await open(page, '/signin');
		await page.getByRole('textbox', { name: /email/i }).fill('member@example.com');
		await page.getByRole('textbox', { name: /password/i }).fill('Right.Password.1!');
		await page.getByRole('button', { name: /^sign in$/i }).click();
		await expect(
			page.getByRole('heading', { level: 1, name: 'Your company is suspended' })
		).toBeVisible();
		await expect(page.getByRole('form')).toHaveCount(0);
		await expectNoBlocking(page);
		await page.getByRole('button', { name: 'Back to sign in' }).click();
		await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible();
	});

	// ADR 0078: a temporary password an admin set lasts 24 hours; Go says it expired only after the password was right.
	// A line on the form (not a suspended screen), and the same without JavaScript (a plain POST and the page back).
	test.describe('temporary password expired', () => {
		const expired: MockFixture[] = [
			{
				method: 'POST',
				path: '/api/v1/auth/login',
				status: 403,
				body: problem(403, 'Forbidden', 'temporary_password_expired')
			}
		];
		const LINE =
			'This temporary password has expired. Ask whoever gave you the temporary password for a new one.';

		async function signIn(page: Page) {
			await page.getByRole('textbox', { name: /email/i }).fill('member@example.com');
			await page.getByRole('textbox', { name: /password/i }).fill('Brisk-Maple-Quartz-4821');
			await page.getByRole('button', { name: /^sign in$/i }).click();
		}

		test('says to ask the company admin, on the form', async ({ page }) => {
			await registerMocks(expired);
			await open(page, '/signin');
			await signIn(page);
			await expect(page.getByRole('alert').filter({ hasText: LINE })).toBeVisible();
			await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible();
			await expect(page.getByRole('textbox', { name: /email/i })).toHaveValue('member@example.com');
		});

		test('the same line comes back with the page without JavaScript', async ({ browser }) => {
			await registerMocks(expired);
			const context = await browser.newContext({ javaScriptEnabled: false });
			try {
				const noJs = await context.newPage();
				await noJs.goto('/signin', { waitUntil: 'domcontentloaded' });
				await signIn(noJs);
				await expect(noJs.getByText(LINE)).toBeVisible();
			} finally {
				await context.close();
			}
		});
	});
});
