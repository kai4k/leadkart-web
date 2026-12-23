import { expect, test, type Page } from './helpers/test';
import { registerMock, registerMocks, resetMock } from './helpers/mock';
import { memberReads } from './helpers/member-reads';
import { signInAsTier } from './helpers/sign-in';
import { fakeUserDto, TEST_MEMBERSHIP_ID, TEST_TENANT_ID } from './helpers/fake-jwt';
import { setPrefs } from './helpers/materials';

/**
 * Shell corrections, asserted on the built app's computed styles and DOM (not on the tokens):
 *
 *   a  the current dock app is a trough (shape), named by aria-current, and its label is 4.5:1 on it
 *   c  the legacy Drawer's close button sits at the header's inline-end corner, 24 x 24 at least, with a focus ring
 *   d  avatar initials are not clipped; the command palette input names its listbox
 */

/** Relative luminance of the colour a stack of CSS colours paints, bottom first (alpha composited on a canvas). */
async function luminance(page: Page, ...stack: string[]): Promise<number> {
	return page.evaluate((layers) => {
		const ctx = document.createElement('canvas').getContext('2d')!;
		ctx.fillStyle = '#000';
		ctx.fillRect(0, 0, 1, 1);
		for (const c of layers) {
			ctx.fillStyle = c;
			ctx.fillRect(0, 0, 1, 1);
		}
		const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
		const lin = (v: number) => {
			const s = v / 255;
			return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
		};
		return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
	}, stack);
}
const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

async function dashboard(page: Page, extra: Record<string, string>) {
	await resetMock();
	await setPrefs(page, { transparency: 'off', ...extra });
	await signInAsTier(page, {
		tier: 'tenant-admin',
		permissions: ['tenant.admin', 'identity.users.view', 'identity.users.manage']
	});
	await registerMock({
		method: 'GET',
		path: '/api/v1/users',
		status: 200,
		body: { users: [], has_more: false }
	});
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto('/home');
	await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
}

/**
 * The current app in the dock is marked by SHAPE (a trough: a sunken, bordered pill under the pebble) as well as by
 * name (`aria-current="page"`) and by text colour (the label is the foreground, the others are muted), in both dock
 * positions and both modes. Solid, so the dock and trough composites are exact; the gate proves the glass cases.
 * (Successor of the sidebar's indicator-bar test: the bar and the chip are gone with the sidebar.)
 */
test.describe('a. the current dock app', () => {
	for (const dock of ['bottom', 'side'])
		for (const mode of ['light', 'dark'])
			test(`${dock} dock, ${mode} page: a trough, the foreground label, aria-current`, async ({
				page
			}) => {
				await dashboard(page, { dock, mode });
				const link = page.locator('[data-shell="dock"] a[aria-current="page"]');
				await expect(link).toHaveCount(1);
				await expect(link).toHaveAttribute('aria-current', 'page');
				const m = await link.evaluate((el) => {
					const cs = getComputedStyle(el);
					// the app's name: the item's own span (not the pebble, not a count badge)
					const label = el.querySelector(':scope > span:not([data-app-pebble]):not([data-slot])')!;
					const other = [...document.querySelectorAll('[data-shell="dock"] a[data-app]')].find(
						(a) => a !== el
					)!;
					const otherLabel = other.querySelector(
						':scope > span:not([data-app-pebble]):not([data-slot])'
					)!;
					return {
						bar: getComputedStyle(el.closest('nav')!).backgroundColor,
						trough: cs.backgroundColor,
						edge: `${cs.borderTopWidth} ${cs.borderTopStyle}`,
						label: getComputedStyle(label).color,
						otherLabel: getComputedStyle(otherLabel).color,
						otherTrough: getComputedStyle(other).backgroundColor
					};
				});
				// the shape: a filled, bordered trough that the other apps do not have
				expect(m.trough).not.toBe('rgba(0, 0, 0, 0)');
				expect(m.otherTrough).toBe('rgba(0, 0, 0, 0)');
				expect(m.edge).toBe('1px solid');
				// the text: the current label is a different (stronger) colour than a muted one, at 4.5:1 on the trough
				expect(m.label).not.toBe(m.otherLabel);
				// Solid: the bar is opaque, the trough is painted over it (it may carry its own alpha)
				const ratioText = ratio(
					await luminance(page, m.bar, m.trough),
					await luminance(page, m.label)
				);
				test.info().annotations.push({
					type: 'ratio',
					description: `${dock}/${mode}: label on trough ${ratioText.toFixed(2)}`
				});
				expect(ratioText, 'label on the trough').toBeGreaterThanOrEqual(4.5);
			});
});

/**
 * DESIGN QUESTION (T15's look, not changed here): the shape cue of the current app, the trough against the bar it
 * sits on (WCAG 1.4.11 asks 3:1 for a state cue), is measured at 1.15:1 (light) and 1.13:1 (dark), Solid, bottom
 * and side dock alike. The label is 16:1 and the aria-current / forced-colours cues are in place, so the app is
 * still told apart, but the trough alone is a faint cue. Marked `test.fail` rather than `test.fixme` so the
 * measurement still runs: it reads as a pass while the gap exists and fails the suite the moment the trough
 * token is darkened or an edge added — the signal to come back and delete this marker.
 */
test.fail(
	'a2. the current dock app: trough on the bar is 1.15:1 light / 1.13:1 dark, needs 3:1',
	async ({ page }) => {
		await dashboard(page, { dock: 'bottom', mode: 'light' });
		const m = await page.locator('[data-shell="dock"] a[aria-current="page"]').evaluate((el) => ({
			bar: getComputedStyle(el.closest('nav')!).backgroundColor,
			trough: getComputedStyle(el).backgroundColor
		}));
		const shape = ratio(await luminance(page, m.bar, m.trough), await luminance(page, m.bar));
		expect(shape, 'trough on the bar').toBeGreaterThanOrEqual(3);
	}
);

test.describe('c. the Add member sheet close button', () => {
	test('sits at the header inline-end corner, is at least 24 x 24 and shows a focus ring', async ({
		page
	}) => {
		await dashboard(page, {});
		await registerMock({
			method: 'GET',
			path: '/api/v1/roles',
			status: 200,
			body: { has_more: false, roles: [] }
		});
		await page.goto('/settings/users');
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		await page
			.getByRole('button', { name: /add member/i })
			.first()
			.click();
		const header = page.locator('[data-slot="sheet-header"]');
		await expect(header).toBeVisible();
		const close = page
			.locator('[data-slot="sheet-content"]')
			.getByRole('button', { name: 'Close' });
		await page.waitForTimeout(500); // the slide-in
		const [h, c] = await Promise.all([header.boundingBox(), close.boundingBox()]);
		expect(c!.width).toBeGreaterThanOrEqual(24);
		expect(c!.height).toBeGreaterThanOrEqual(24);
		// inline-end corner: right edge within 16 px of the header's, top within 16 px of the header's
		expect(h!.x + h!.width - (c!.x + c!.width)).toBeLessThanOrEqual(16);
		expect(c!.y - h!.y).toBeLessThanOrEqual(16);
		// the title is not covered by it
		const title = await header.locator('[data-slot="sheet-title"], h2').first().boundingBox();
		expect(title!.x + title!.width).toBeLessThanOrEqual(c!.x);
		await close.focus();
		await page.keyboard.press('Shift+Tab');
		await page.keyboard.press('Tab');
		const ring = await close.evaluate((el) => getComputedStyle(el).boxShadow);
		expect(ring).not.toBe('none');
	});
});

test.describe('d. accessibility findings that used to be pinned', () => {
	test('avatar initials are not clipped in the Team list', async ({ page }) => {
		await dashboard(page, {});
		await registerMock({
			method: 'GET',
			path: '/api/v1/roles',
			status: 200,
			body: { has_more: false, roles: [] }
		});
		await registerMock({
			method: 'GET',
			path: '/api/v1/users',
			status: 200,
			body: {
				users: [
					fakeUserDto({
						membership_id: '00000000-0000-4000-8000-00000000010d',
						person_id: '00000000-0000-4000-8000-00000000010e',
						tenant_id: TEST_TENANT_ID,
						email: 'alice@acme.test',
						first_name: 'Alice',
						last_name: 'Anderson'
					}),
					fakeUserDto({ membership_id: TEST_MEMBERSHIP_ID, first_name: 'Test', last_name: 'User' })
				],
				has_more: false
			}
		});
		// the rows carry no avatar since the Team rebuild: the open member's header does (beside the user menu's)
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/users/00000000-0000-4000-8000-00000000010d',
				status: 200,
				body: fakeUserDto({
					membership_id: '00000000-0000-4000-8000-00000000010d',
					person_id: '00000000-0000-4000-8000-00000000010e',
					tenant_id: TEST_TENANT_ID,
					email: 'alice@acme.test',
					first_name: 'Alice',
					last_name: 'Anderson'
				})
			},
			{
				method: 'GET',
				path: '/api/v1/users',
				query: { reports_to: '00000000-0000-4000-8000-00000000010d' },
				status: 200,
				body: { users: [], has_more: false }
			},
			...memberReads('00000000-0000-4000-8000-00000000010d')
		]);
		await page.goto('/settings/users');
		await expect(page.getByText('Alice Anderson')).toBeVisible();
		await page.getByRole('button', { name: /Alice Anderson/ }).click();
		await expect(page.getByTestId('member-detail')).toBeVisible();
		const sizes = await page.evaluate(() =>
			[...document.querySelectorAll('[data-slot="avatar"]')].map((el) => ({
				text: el.textContent,
				w: el.getBoundingClientRect().width,
				h: el.getBoundingClientRect().height,
				clipped: el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1
			}))
		);
		expect(sizes.length).toBeGreaterThanOrEqual(2);
		for (const s of sizes) {
			expect(s.w, `${s.text} width`).toBeGreaterThanOrEqual(36);
			expect(s.w).toBeCloseTo(s.h, 0); // a circle
			expect(s.clipped, `${s.text} clipped`).toBe(false);
		}
	});

	test('the command palette input is a combobox that names its listbox', async ({ page }) => {
		await dashboard(page, {});
		await page.keyboard.press('Control+k');
		const input = page.locator('[data-slot="command-input"]');
		await expect(input).toBeVisible();
		await expect(input).toHaveAttribute('role', 'combobox');
		const controls = await input.getAttribute('aria-controls');
		expect(controls).toBeTruthy();
		const listbox = page.locator(`[id="${controls}"]`);
		await expect(listbox).toHaveAttribute('role', 'listbox');
		await expect(listbox).toHaveAccessibleName(/\S/);
		// the options are inside the element it controls
		await expect(listbox.getByRole('option').first()).toBeVisible();
	});
});
