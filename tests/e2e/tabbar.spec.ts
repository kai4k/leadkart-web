import type { Locator } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from './helpers/test';
import { resetMock } from './helpers/mock';
import { countFilteredLayers, liveFilteredLayers, setPrefs } from './helpers/materials';
import { scrollSettled, settleForScan } from './helpers/settle';
import { tabBarMore } from './helpers/shell';
import { MORE_SHEET_APPS, TAB_BAR_KEYS } from './helpers/dock-apps';

/**
 * The phone tab bar on the shell fixture `/styleguide/shell` (AppShell mounts it in Task 18).
 *
 * The phone shell is the SAME desk with a different bottom occupant: the dock gives way to the tab bar (the four
 * apps this viewer uses most around a centre New, then More: the rest of the apps and the account), the bar claims its
 * room through the dock's own band token (so the screen needs no phone rule of its own), and the bulk-action
 * bar takes the bar's place while rows are selected. At most two blurred layers on a phone: the top bar and
 * the tab bar (or the bulk bar in its place); every sheet and menu is milk.
 *
 * The fixture takes `?apps=few|six|all`, `?app=<key>`, `?new=0` (a viewer who may create nothing) and `?bar=1`
 * (the real top bar). Phone viewports: 390 x 844 and 360 x 780, with touch.
 */

const PHONE = { width: 390, height: 844 };
const SMALL = { width: 360, height: 780 };

type Box = { x: number; y: number; width: number; height: number };
const box = async (l: Locator): Promise<Box> => {
	const b = await l.boundingBox();
	if (!b) throw new Error('not rendered');
	return b;
};

async function open(page: Page, query = '', size = PHONE) {
	await setPrefs(page, { transparency: 'glass' });
	await page.setViewportSize(size);
	await page.goto(`/styleguide/shell${query}`);
	await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
	await expect(page.locator('[data-shell="tabbar"]')).toBeAttached();
}

const tabbar = (page: Page) => page.locator('[data-shell="tabbar"]');
const tabNav = (page: Page) => tabbar(page).getByRole('navigation', { name: 'Apps' });
const tabs = (page: Page) => tabNav(page).locator('a[data-app]');
const keys = async (page: Page) =>
	tabs(page).evaluateAll((els) => els.map((e) => e.getAttribute('data-app')));
const newButton = (page: Page) => tabbar(page).getByRole('button', { name: 'New', exact: true });
const moreButton = tabBarMore;
const screen = (page: Page) => page.locator('[data-shell="screen"]');

test.describe('the phone tab bar', () => {
	test.use({ viewport: PHONE, hasTouch: true });
	test.beforeEach(async () => {
		await resetMock();
	});

	test('replaces the dock: visible, with four tabs, a centre New and More (six apps)', async ({
		page
	}) => {
		await open(page);
		await expect(tabbar(page)).toBeVisible();
		await expect(page.locator('[data-shell="dock"]')).toBeHidden();
		expect(await keys(page)).toEqual(['home', 'leads', 'orders', 'stock']);
		await expect(newButton(page)).toBeVisible();
		await expect(moreButton(page)).toBeVisible();
		// New sits between the second and third tab
		const [t2, nw, t3] = await Promise.all([
			box(tabs(page).nth(1)),
			box(newButton(page)),
			box(tabs(page).nth(2))
		]);
		expect(nw.x).toBeGreaterThanOrEqual(t2.x + t2.width - 1);
		expect(nw.x + nw.width).toBeLessThanOrEqual(t3.x + 1);
	});

	test('a viewer with two apps gets two tabs, New and a More that holds only the account', async ({
		page
	}) => {
		await open(page, '?apps=few');
		expect(await keys(page)).toEqual(['home', 'settings']);
		await expect(newButton(page)).toBeVisible();
		// More is never empty: Account, Look and feel and Sign out are two taps away on every phone
		await moreButton(page).click();
		const sheet = page.locator('[data-slot="sheet-content"]');
		await expect(sheet.locator('a[data-app]')).toHaveCount(0);
		await expect(sheet.getByRole('link')).toHaveText(['Account & Security']);
		await expect(sheet.getByRole('button', { name: 'Look and feel…' })).toBeVisible();
		await expect(sheet.getByRole('button', { name: 'Sign out' })).toBeVisible();
	});

	test('a viewer who may create nothing gets no New', async ({ page }) => {
		await open(page, '?new=0');
		expect(await keys(page)).toHaveLength(4);
		await expect(newButton(page)).toHaveCount(0);
	});

	test('every app: four tabs, New and More, and More lists the others', async ({ page }) => {
		await open(page, '?apps=all');
		expect(await keys(page)).toEqual([...TAB_BAR_KEYS]);
		await moreButton(page).click();
		const sheet = page.locator('[data-slot="sheet-content"]');
		await expect(sheet).toBeVisible();
		await expect(sheet.getByRole('link')).toHaveText([...MORE_SHEET_APPS, 'Account & Security']);
		// a sheet is milk, never glass
		await expect(sheet).toHaveCSS('backdrop-filter', 'none');
	});

	test('More opens an app and the sheet closes', async ({ page }) => {
		await open(page, '?app=home');
		await moreButton(page).click();
		await page.locator('[data-slot="sheet-content"]').getByRole('link', { name: 'Team' }).click();
		await expect(page.locator('[data-screen="team"]')).toBeVisible();
		await expect(page.locator('[data-slot="sheet-content"]')).toBeHidden();
		// the current app is behind More, so More wears the trough
		await expect(moreButton(page)).toHaveAttribute('data-on', 'true');
	});

	test('New opens a milk menu with the create list', async ({ page }) => {
		await open(page);
		await newButton(page).tap();
		const menu = page.locator('[data-slot="dropdown-menu-content"]');
		await expect(menu).toBeVisible();
		await expect(menu.getByRole('menuitem')).toHaveText(['New role']);
		await expect(menu).toHaveCSS('backdrop-filter', 'none');
	});

	for (const size of [PHONE, SMALL, { width: 360, height: 568 }, { width: 320, height: 480 }])
		test(`the raised New button keeps its whole focus ring inside the area that is not clipped at ${size.width} x ${size.height}`, async ({
			page
		}) => {
			await open(page, '', size);
			// a keyboard focus (Tab from the page start reaches the bar's controls in order) so :focus-visible applies
			await page.keyboard.press('Tab');
			await newButton(page).focus();
			await expect(newButton(page)).toBeFocused();
			const geometry = await newButton(page).evaluate((el) => {
				const rect = (n: Element) => {
					const r = n.getBoundingClientRect();
					return { top: r.top, bottom: r.bottom, left: r.left, right: r.right };
				};
				// the farthest reach of the ring: the largest spread among the box-shadows that draw it
				const reach = Math.max(
					0,
					...[...getComputedStyle(el).boxShadow.matchAll(/(-?[\d.]+)px/g)]
						.map((m) => Number(m[1]))
						.filter((_, i) => i % 4 === 3)
				);
				// every ancestor up to the tab bar that clips its overflow: the ring must fit inside the tightest one
				const clips: Array<ReturnType<typeof rect>> = [];
				for (let n = el.parentElement; n; n = n.parentElement) {
					const o = getComputedStyle(n);
					if (o.overflowY !== 'visible') {
						const r = n.getBoundingClientRect();
						const pad = Number.parseFloat(o.borderTopWidth);
						clips.push({ top: r.top + pad, bottom: r.bottom - pad, left: r.left, right: r.right });
					}
					if (n.matches('[data-shell="tabbar"]')) break;
				}
				return { button: rect(el), reach, clips };
			});
			expect(geometry.reach, 'a visible focus ring').toBeGreaterThan(0);
			for (const clip of geometry.clips) {
				expect(geometry.button.top - geometry.reach).toBeGreaterThanOrEqual(clip.top - 0.01);
				expect(geometry.button.bottom + geometry.reach).toBeLessThanOrEqual(clip.bottom + 0.01);
				expect(geometry.button.left - geometry.reach).toBeGreaterThanOrEqual(clip.left - 0.01);
				expect(geometry.button.right + geometry.reach).toBeLessThanOrEqual(clip.right + 0.01);
			}
		});

	test('labels are 12px or more, every target is 44px or more', async ({ page }) => {
		await open(page);
		const sizes = await tabbar(page).evaluate((bar) =>
			[...bar.querySelectorAll('nav a, nav button')].map((el) => {
				const r = el.getBoundingClientRect();
				const label = [...el.querySelectorAll('span')].find(
					(s) =>
						s.textContent?.trim() && !s.hasAttribute('data-app-pebble') && s.children.length === 0
				);
				return {
					name: el.getAttribute('aria-label') ?? el.textContent?.trim(),
					w: r.width,
					h: r.height,
					font: label ? parseFloat(getComputedStyle(label).fontSize) : null
				};
			})
		);
		expect(sizes.length).toBe(6);
		for (const s of sizes) {
			expect(s.w, `${s.name} width`).toBeGreaterThanOrEqual(44);
			expect(s.h, `${s.name} height`).toBeGreaterThanOrEqual(44);
			if (s.font !== null) expect(s.font, `${s.name} label`).toBeGreaterThanOrEqual(12);
		}
		expect(sizes.filter((s) => s.font !== null)).toHaveLength(5); // four tabs and More name themselves; New is a glyph
	});

	for (const size of [PHONE, SMALL]) {
		test(`fits the screen at ${size.width} x ${size.height}: nothing overflows, no page scroll`, async ({
			page
		}) => {
			await open(page, '?apps=all&bar=1', size);
			const bar = await box(tabbar(page));
			expect(bar.x).toBeGreaterThanOrEqual(0);
			expect(bar.x + bar.width).toBeLessThanOrEqual(size.width);
			// the bar floats above the bottom edge (the safe-area gutter), never flush with it
			expect(bar.y + bar.height).toBeLessThan(size.height - 2);
			for (const el of await tabNav(page).locator('a, button').all()) {
				const b = await box(el);
				expect(b.x).toBeGreaterThanOrEqual(bar.x - 0.5);
				expect(b.x + b.width).toBeLessThanOrEqual(bar.x + bar.width + 0.5);
			}
			const overflow = await page.evaluate(
				() => document.documentElement.scrollWidth - window.innerWidth
			);
			expect(overflow).toBeLessThanOrEqual(0);
		});
	}

	test('the screen ends where the tab bar begins, and a focused last control is not covered', async ({
		page
	}) => {
		await open(page, '?app=orders');
		const sc = screen(page);
		await sc.evaluate((e) => e.scrollTo(0, e.scrollHeight));
		const [s, bar] = await Promise.all([box(sc), box(tabbar(page))]);
		expect(s.y + s.height).toBeLessThanOrEqual(bar.y + 0.5);
		const last = page.getByTestId('last-control');
		await last.focus();
		const lb = await box(last);
		const covered = await page.evaluate(
			([x, y]) => {
				const top = document.elementFromPoint(x!, y!);
				return !!top?.closest('[data-shell="tabbar"]');
			},
			[lb.x + lb.width / 2, lb.y + lb.height / 2]
		);
		expect(covered).toBe(false);
		expect(lb.y + lb.height).toBeLessThanOrEqual(bar.y + 0.5);
	});

	test('one shape on every screen: opening another app moves the highlight and nothing else', async ({
		page
	}) => {
		const shape = async () => {
			await page.waitForTimeout(250);
			return tabbar(page).evaluate((bar) => ({
				bar: JSON.stringify(bar.getBoundingClientRect()),
				items: [...bar.querySelectorAll('nav a, nav button')].map((e) =>
					JSON.stringify(e.getBoundingClientRect())
				)
			}));
		};
		await open(page, '?app=home');
		const home = await shape();
		await tabs(page).nth(1).click(); // Leads
		await expect(page.locator('[data-screen="leads"]')).toBeVisible();
		expect(await shape()).toEqual(home);
		await screen(page).evaluate((e) => e.scrollTo(0, e.scrollHeight));
		expect(await shape()).toEqual(home);
		await expect(tabs(page).nth(1)).toHaveAttribute('aria-current', 'page');
	});

	test('tabs open their app; the link is a real client-side navigation', async ({ page }) => {
		await open(page);
		await tabs(page).nth(2).click();
		await expect(page.locator('[data-screen="orders"]')).toBeVisible();
		await expect(tabs(page).nth(2)).toHaveAttribute('aria-current', 'page');
	});

	// the dock's cue, the same everywhere (owner, 2026-12-04): under 360 px the cells outrun the bar
	test('at 320 px the bar scrolls inside itself with the dock cue, and the arrow reaches More', async ({
		page
	}) => {
		// at once, not smooth (headless Firefox moves a smooth scroll in bursts: three still frames are not rest)
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await open(page, '?apps=all', { width: 320, height: 480 });
		const cue = (side: 'back' | 'forward') => tabbar(page).locator(`[data-scroll-cue="${side}"]`);
		// whether the cells outrun 320 px depends on the engine's font metrics (WebKit fits them): a longer name makes
		// sure, and shows the cue follows a name that grows (the row watches its track)
		await tabs(page)
			.first()
			.locator(':scope > span:not([data-app-pebble])')
			.evaluate((e) => (e.textContent = `${e.textContent} and everything`));
		await expect
			.poll(() => tabNav(page).evaluate((e) => e.scrollWidth - e.clientWidth))
			.toBeGreaterThan(1);
		expect(
			await tabNav(page).evaluate((e) => e.scrollWidth - e.clientWidth),
			'the cells outrun the bar'
		).toBeGreaterThan(1);
		await expect(cue('forward')).toBeVisible();
		await expect(cue('back')).toBeHidden();
		await expect(cue('forward')).toHaveAccessibleName('Show more apps');
		await expect(tabbar(page)).toHaveAttribute('data-scroll-forward', 'true');
		expect(await tabNav(page).evaluate((e) => getComputedStyle(e).maskImage)).toContain('gradient');
		const at = () => tabNav(page).evaluate((e) => e.scrollLeft);
		// (shown: its `data-hidden`, not its paint, which fades out after its edge is reached)
		const shown = (side: 'back' | 'forward') =>
			cue(side).evaluate((b) => !b.hasAttribute('data-hidden'));
		for (let press = 0; press < 6 && (await shown('forward')); press++) {
			const from = await at();
			await cue('forward').click();
			// the bar moves (smoothly), then comes to rest
			await expect.poll(at).not.toBe(from);
			await scrollSettled(page, '[data-shell="tabbar"] nav');
		}
		await expect(cue('forward')).toBeHidden();
		await expect(cue('back')).toBeVisible();
		// More is whole in view, clear of the back arrow, and opens its sheet
		await expect
			.poll(() =>
				moreButton(page).evaluate((more) => {
					const r = more.getBoundingClientRect();
					const row = more.closest('nav')!.getBoundingClientRect();
					const back = document.querySelector('[data-shell="tabbar"] [data-scroll-cue="back"]')!;
					return r.right <= row.right + 0.5 && r.left >= back.getBoundingClientRect().right - 0.5;
				})
			)
			.toBe(true);
		await moreButton(page).click();
		await expect(page.getByRole('dialog', { name: 'More apps' })).toBeVisible();
	});
});

test.describe('the phone top bar', () => {
	test.use({ viewport: PHONE, hasTouch: true });

	test('is the page title and the bell: no brand, crumb, New or mode toggle', async ({ page }) => {
		await open(page, '?bar=1&app=leads');
		const bar = page.locator('[data-shell="topbar"]');
		await expect(bar.locator('[data-phone-title]')).toBeVisible();
		await expect(bar.locator('[data-phone-title]')).toHaveText('Home');
		await expect(bar.getByRole('link', { name: 'LeadKart home' })).toBeHidden();
		await expect(bar.getByRole('navigation', { name: 'You are here' })).toBeHidden();
		await expect(bar.getByRole('button', { name: 'New', exact: true })).toBeHidden();
		await expect(bar.getByRole('button', { name: /light and dark/i })).toBeHidden();
		await expect(bar.getByRole('button', { name: /^Notifications/ })).toBeVisible();
		// the bar fits the phone
		const b = await box(bar);
		expect(b.x).toBeGreaterThanOrEqual(0);
		expect(b.x + b.width).toBeLessThanOrEqual(PHONE.width);
	});
});

test.describe('the bulk bar takes the tab bar’s place', () => {
	test.use({ viewport: PHONE, hasTouch: true });
	test.beforeEach(async () => {
		await resetMock();
	});

	test('ticking rows swaps the tabs for the bulk bar in the same capsule; clearing brings the tabs back', async ({
		page
	}) => {
		await open(page, '?bar=1');
		const before = await box(tabbar(page));
		await page.getByRole('checkbox', { name: 'Select row A' }).click();
		await page.getByRole('checkbox', { name: 'Select row B' }).click();
		await expect(tabbar(page)).toHaveAttribute('data-occupant', 'bulk');
		await expect(tabbar(page).getByText('Selected: 2')).toBeVisible();
		await expect(tabs(page)).toHaveCount(0);
		await expect(newButton(page)).toHaveCount(0);
		// one bulk bar on screen, in the tab bar's place
		await expect(page.getByText('Selected: 2')).toHaveCount(1);
		const after = await box(tabbar(page));
		expect(after).toEqual(before);
		await expect(tabbar(page).getByRole('button', { name: 'Archive' })).toBeVisible();
		await tabbar(page)
			.getByRole('button', { name: /Clear selection/ })
			.click();
		await expect(tabbar(page)).toHaveAttribute('data-occupant', 'tabs');
		await expect(tabs(page)).toHaveCount(4);
		await expect(page.getByText('Selected:')).toHaveCount(0);
	});

	test('the bulk bar fits inside the capsule and its buttons are reachable', async ({ page }) => {
		await open(page, '?bar=1', SMALL);
		await page.getByRole('checkbox', { name: 'Select row A' }).click();
		const bar = await box(tabbar(page));
		for (const el of await tabbar(page).getByRole('button').all()) {
			const b = await box(el);
			expect(b.x).toBeGreaterThanOrEqual(bar.x - 0.5);
			expect(b.x + b.width).toBeLessThanOrEqual(bar.x + bar.width + 0.5);
			expect(b.y).toBeGreaterThanOrEqual(bar.y - 0.5);
			expect(b.y + b.height).toBeLessThanOrEqual(bar.y + bar.height + 0.5);
		}
	});

	test('at most two blurred layers on a phone, none inside the scrolling screen: at rest, selecting, More and New open', async ({
		page
	}) => {
		await open(page, '?bar=1&app=orders');
		const expectBudget = async (label: string) => {
			await page.waitForTimeout(300);
			const names = await liveFilteredLayers(page);
			const c = await countFilteredLayers(page);
			test.info().annotations.push({
				type: 'layers',
				description: `${label}: live ${names.length} [${names.join(', ')}]`
			});
			expect(names.length, `${label}: ${names.join(', ')}`).toBeLessThanOrEqual(2);
			expect(c.insideScroller, `${label}: filtered inside the scrolling screen`).toEqual([]);
			return { total: names.length, names };
		};
		const rest = await expectBudget('rest');
		expect(rest.total).toBe(2); // the budget means something only while glass is really on
		expect(rest.names.sort()).toEqual(['tabbar', 'topbar']);

		await moreButton(page).click();
		await expect(page.locator('[data-slot="sheet-content"]')).toBeVisible();
		await expectBudget('More sheet');
		await page.keyboard.press('Escape');
		await expect(page.locator('[data-slot="sheet-content"]')).toBeHidden();

		await newButton(page).tap();
		await expect(page.locator('[data-slot="dropdown-menu-content"]')).toBeVisible();
		await expectBudget('New menu');
		await page.keyboard.press('Escape');

		await page.getByRole('checkbox', { name: 'Select row A' }).click();
		await expect(tabbar(page)).toHaveAttribute('data-occupant', 'bulk');
		const bulk = await expectBudget('selecting');
		expect(bulk.names.sort()).toEqual(['tabbar', 'topbar']);
	});
});

test.describe('what makes a phone', () => {
	test('a fine pointer 700 px wide is not a phone: the dock stays, no tab bar', async ({
		page
	}) => {
		await open(page, '', { width: 700, height: 900 });
		await expect(page.locator('[data-shell="dock"]')).toBeVisible();
		await expect(tabbar(page)).toBeHidden();
	});

	test('a fine pointer at 640 px is a phone', async ({ page }) => {
		await open(page, '', { width: 640, height: 900 });
		await expect(tabbar(page)).toBeVisible();
		await expect(page.locator('[data-shell="dock"]')).toBeHidden();
	});

	test('a desktop never shows the tab bar and its fixture still has the dock', async ({ page }) => {
		await open(page, '', { width: 1280, height: 800 });
		await expect(page.locator('[data-shell="dock"]')).toBeVisible();
		await expect(tabbar(page)).toBeHidden();
	});

	test.describe('coarse pointer', () => {
		test.skip(
			({ browserName }) => browserName === 'firefox',
			'Firefox has no isMobile context option'
		);
		test.use({ viewport: { width: 700, height: 900 }, hasTouch: true, isMobile: true });

		test('a coarse pointer up to 760 px is a phone', async ({ page }) => {
			await open(page, '', { width: 700, height: 900 });
			await expect(tabbar(page)).toBeVisible();
			await expect(page.locator('[data-shell="dock"]')).toBeHidden();
		});

		test('a coarse pointer above 760 px is not (a tablet keeps the dock)', async ({ page }) => {
			await open(page, '', { width: 820, height: 1100 });
			await expect(page.locator('[data-shell="dock"]')).toBeVisible();
			await expect(tabbar(page)).toBeHidden();
		});
	});

	test('a phone on its side (844 x 390) is a tablet-sized desk: dock, no tab bar', async ({
		page
	}) => {
		// 844 is above 640 and, on a fine pointer, above nothing else: the dock's own short-screen tuck applies
		await open(page, '', { width: 844, height: 390 });
		await expect(tabbar(page)).toBeHidden();
	});
});

test.describe('a11y on the phone shell', () => {
	test.use({ viewport: PHONE, hasTouch: true });

	test('tabs, bulk bar and the More sheet have no critical or serious violations', async ({
		page
	}) => {
		await open(page, '?bar=1&app=orders&apps=all');
		const scan = async () => {
			await settleForScan(page);
			const results = await new AxeBuilder({ page })
				.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
				.analyze();
			const bad = results.violations.filter(
				(v) => v.impact === 'serious' || v.impact === 'critical'
			);
			expect(
				bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)
			).toEqual([]);
		};
		await scan();
		await moreButton(page).click();
		await expect(page.locator('[data-slot="sheet-content"]')).toBeVisible();
		await scan();
		await page.keyboard.press('Escape');
		await expect(page.locator('[data-slot="sheet-content"]')).toBeHidden();
		await page.getByRole('checkbox', { name: 'Select row A' }).click();
		await expect(tabbar(page)).toHaveAttribute('data-occupant', 'bulk');
		await scan();
	});
});
