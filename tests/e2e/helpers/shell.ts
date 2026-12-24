import { expect, type Locator, type Page } from '@playwright/test';
import { signInAsTier } from './sign-in';
import { registerMocks } from './mock';
import { ACME } from './enter-scope';
import { setPrefs } from './materials';
import { fakePlatformStats } from '../../support/fake/playwright';

/**
 * Shared by the specs that exercise the real shell (reflow, positions): sign in as the LeadKart super user,
 * give every route the shell specs visit its data, and measure boxes the way the shell's rules are stated
 * (border boxes, no tolerance).
 */

/**
 * The engines' own layout unit: Chromium and WebKit snap boxes to 1/64 px (0.0156), Firefox to 1/60 px (0.0167,
 * reported with float32 noise). Two boxes the shell places edge to edge (the screen's clip and the bar or dock
 * beside it) can differ by that much and no more: 0.02 px covers one unit in every engine; everything else in
 * the shell specs is compared exactly.
 */
export const LAYOUT_UNIT = 0.02;

export type Box = {
	x: number;
	y: number;
	width: number;
	height: number;
	right: number;
	bottom: number;
};

export const ROUTES = ['/home', '/settings/users', '/settings/roles', '/operator/tenants'] as const;
export type ShellRoute = (typeof ROUTES)[number];

/** Sign in once, with every list the routes above read mocked, and set the look preferences. */
export async function signInForShell(page: Page, prefs: Record<string, string> = {}) {
	await setPrefs(page, { transparency: 'glass', ...prefs });
	await signInAsTier(page, { tier: 'platform-super', is_super_user: true });
	await registerMocks([
		{
			method: 'GET',
			path: '/api/v1/platform/stats',
			status: 200,
			body: fakePlatformStats()
		},
		{ method: 'GET', path: '/api/v1/users', status: 200, body: { users: [], has_more: false } },
		{ method: 'GET', path: '/api/v1/roles', status: 200, body: { has_more: false, roles: [] } },
		{
			method: 'GET',
			path: '/api/v1/platform/tenants',
			status: 200,
			body: { has_more: false, tenants: [ACME] }
		},
		{
			method: 'GET',
			path: '/api/v1/tenants',
			status: 200,
			body: { has_more: false, tenants: [ACME] }
		}
	]);
}

/** Open a route in the real shell and wait until it is hydrated and its dock (or tab bar) is there. */
export async function visit(page: Page, route: string) {
	await page.goto(route);
	await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
	await expect(page.locator('[data-shell="screen"]')).toBeVisible();
}

export async function box(l: Locator): Promise<Box> {
	const b = await l.boundingBox();
	if (!b) throw new Error(`not rendered: ${String(l)}`);
	return { ...b, right: b.x + b.width, bottom: b.y + b.height };
}

export const screenOf = (page: Page) => page.locator('[data-shell="screen"]');
export const barOf = (page: Page) => page.locator('[data-shell="topbar"]');
export const dockOf = (page: Page) => page.locator('[data-shell="dock"] nav');
export const tabbarOf = (page: Page) => page.locator('[data-shell="tabbar"]');
/**
 * The phone tab bar's More, found inside the tab bar and by its exact name: a page's own button whose name holds
 * "more" (Home's Today card says "N more to do") is never taken for it (FWR-M8).
 */
export const tabBarMore = (page: Page) =>
	tabbarOf(page).getByRole('button', { name: 'More', exact: true });

/**
 * The whole painted box of the focus ring of the first or last focusable control inside the screen: the control's
 * box grown by the larger of 6 px and its ring (box-shadow spread + offset, or outline width + offset). Focuses it
 * first (the screen scrolls it into view with its scroll padding) and measures after the scroll: WebKit reveals a
 * focused control at its next rendering update, not inside `focus()` as Chromium and Firefox do, so the box is read
 * two frames later (a rect read in the same task is the one before the reveal: 10 px above the clip at 200% zoom).
 */
export async function ringBox(page: Page, which: 'first' | 'last') {
	return screenOf(page).evaluate(async (screen, w) => {
		const sel =
			'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select, textarea, [tabindex]:not([tabindex="-1"])';
		const all = [...screen.querySelectorAll<HTMLElement>(sel)].filter((e) => {
			const r = e.getBoundingClientRect();
			return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden';
		});
		if (all.length === 0) return null;
		const el = w === 'first' ? all[0]! : all[all.length - 1]!;
		if (w === 'last') screen.scrollTop = screen.scrollHeight;
		el.focus({ preventScroll: false });
		await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
		const cs = getComputedStyle(el);
		const outline =
			cs.outlineStyle === 'none'
				? 0
				: parseFloat(cs.outlineWidth) + parseFloat(cs.outlineOffset || '0');
		const grow = Math.max(6, outline);
		const r = el.getBoundingClientRect();
		const clip = screen.getBoundingClientRect();
		return {
			name: el.getAttribute('aria-label') ?? el.textContent?.trim().slice(0, 30) ?? el.tagName,
			ring: {
				left: r.left - grow,
				top: r.top - grow,
				right: r.right + grow,
				bottom: r.bottom + grow
			},
			clip: { left: clip.left, top: clip.top, right: clip.right, bottom: clip.bottom }
		};
	}, which);
}
