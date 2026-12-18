import { expect, type Locator, type Page } from '@playwright/test';
import { signInAsTier } from './sign-in';
import { registerMock } from './mock';
import { fakeLead } from '../../support/fake/playwright';
import { appOrigin } from './worker-ports';
import { animationsEnded } from './settle';

/**
 * Filtered layers of the page (plan section 5): every element whose computed `backdrop-filter` is not `none`, whatever
 * class gave it. `overScroll` counts the ones that sit OVER MOVING CONTENT: a visible filtered box that is
 * `position: fixed` or `sticky`, or that overlaps the visible box of a scroll container (the page, or any element with
 * `overflow: auto|scroll` that really scrolls) which does not contain it. So a glass sticky table header counts even
 * though it is no `.material-bar`. `area` is the share of the viewport the filtered boxes cover (overlaps counted
 * twice: the budget is a ceiling, not a measurement of unique pixels). `insideScroller` lists filtered elements that
 * sit INSIDE a non-page scroll container (the plan forbids them: they repaint on every scroll).
 */
export async function countFilteredLayers(page: Page): Promise<{
	total: number;
	overScroll: number;
	area: number;
	names: string[];
	insideScroller: string[];
}> {
	return page.evaluate(() => {
		const filtered: Element[] = [];
		for (const el of document.querySelectorAll('*')) {
			const cs = getComputedStyle(el);
			const f = cs.backdropFilter || (cs as unknown as Record<string, string>).webkitBackdropFilter;
			if (f && f !== 'none') filtered.push(el);
		}
		const vw = window.innerWidth;
		const vh = window.innerHeight;
		// The shell's screen IS the page's scroller (the desk is fixed, so the document never scrolls): it plays the
		// part the viewport used to, and is not a "scroll container inside the page" in the sense of the budget.
		const scrollers = [...document.querySelectorAll('*')].filter((e) => {
			const cs = getComputedStyle(e);
			return (
				/(auto|scroll)/.test(cs.overflowY) &&
				e.scrollHeight > e.clientHeight + 1 &&
				e !== document.body &&
				e !== document.documentElement &&
				e.getAttribute('data-shell') !== 'screen'
			);
		});
		const overlap = (a: DOMRect, b: DOMRect) =>
			Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
			Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
		let area = 0;
		let overScroll = 0;
		const insideScroller: string[] = [];
		const name = (e: Element) =>
			e.getAttribute('data-slot') ?? e.getAttribute('data-shell') ?? e.tagName.toLowerCase();
		for (const el of filtered) {
			const r = el.getBoundingClientRect();
			const w = Math.max(0, Math.min(r.right, vw) - Math.max(r.left, 0));
			const h = Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
			area += w * h;
			if (w * h <= 0) continue;
			const pos = getComputedStyle(el).position;
			const overAScroller = scrollers.some(
				(sc) => !sc.contains(el) && overlap(r, sc.getBoundingClientRect()) > 0
			);
			// the shell's furniture (the bar, the dock, the tab bar) is absolute inside the fixed desk: it is what
			// `fixed` was before, and it frames the moving screen, so it counts as over moving content
			const furniture =
				el.closest('[data-shell="topbar"], [data-shell="dock"], [data-shell="tabbar"]') !== null;
			if (pos === 'fixed' || pos === 'sticky' || furniture || overAScroller) overScroll++;
			if (scrollers.some((sc) => sc.contains(el))) insideScroller.push(name(el));
		}
		return {
			total: filtered.length,
			overScroll,
			area: area / (vw * vh),
			names: filtered.map(name),
			insideScroller
		};
	});
}

/**
 * The LIVE filtered layers: elements with a backdrop filter that are really rendered, named by `data-slot`,
 * `data-shell` or tag. A hidden element (the dock on a phone is `display: none` and stays in the page) makes no
 * layer and costs nothing, so it is not counted. The phone specs assert exact names with this.
 */
export async function liveFilteredLayers(page: Page): Promise<string[]> {
	return page.evaluate(() =>
		[...document.querySelectorAll('*')]
			.filter((el) => {
				const cs = getComputedStyle(el);
				const f =
					cs.backdropFilter || (cs as unknown as Record<string, string>).webkitBackdropFilter;
				return !!f && f !== 'none' && el.getClientRects().length > 0;
			})
			.map(
				(el) =>
					el.getAttribute('data-slot') ?? el.getAttribute('data-shell') ?? el.tagName.toLowerCase()
			)
	);
}

/**
 * Material elements that contain a `position: fixed` descendant (Filter Effects 2 section 2: a backdrop filter makes
 * the element the containing block of fixed descendants, so a fixed child would stop being fixed to the viewport).
 * Returns a description of each offender; the budget asserts it is empty.
 */
export async function hasFixedDescendant(page: Page): Promise<string[]> {
	return page.evaluate(() => {
		const bad: string[] = [];
		const material = document.querySelectorAll('.material-bar, .material-glass');
		for (const m of material) {
			for (const d of m.querySelectorAll('*')) {
				if (getComputedStyle(d).position === 'fixed')
					bad.push(
						`${m.getAttribute('data-slot') ?? m.className.toString().slice(0, 40)} > ${d.tagName.toLowerCase()}`
					);
			}
		}
		return bad;
	});
}

/** Shared by the material specs: the lk_ui cookie value for a set of preference overrides, and a signed-in /leads list with two rows. */
const b64url = (s: string) =>
	Buffer.from(s, 'utf8')
		.toString('base64')
		.replaceAll('+', '-')
		.replaceAll('/', '_')
		.replace(/=+$/, '');

export const prefs = (extra: Record<string, string>) =>
	b64url(
		JSON.stringify({
			v: 2,
			mode: 'light',
			palette: 'iris',
			dock: 'bottom',
			autoHideDock: 'off',
			density: 'comfortable',
			transparency: 'glass',
			...extra
		})
	);

const LEAD_OWNER = '00000000-0000-4000-8000-0000000000b1';

/** A full lead of the list the material specs scroll (the one lead factory, `fakeLead`). */
export const LEAD = (id: string, name: string) =>
	fakeLead({
		id,
		contact_name: name,
		city: 'Mumbai',
		district: 'Mumbai',
		state: 'Maharashtra',
		pincode: '400001',
		business_type: 'PCD',
		medicine_system: 'Allopathic',
		has_drug_licence: true,
		has_gst: true,
		gst_verified: true,
		assignee_membership_id: LEAD_OWNER,
		created_at: '2026-05-01T10:00:00Z'
	});

/** The leads list names each lead's owner from one names read. */
export const LEAD_OWNER_NAMES = {
	method: 'GET' as const,
	path: '/api/v1/users/names',
	status: 200,
	body: { names: [{ id: LEAD_OWNER, display_name: 'Neha Verma', status: 'active' }] }
};

export async function setPrefs(page: Page, extra: Record<string, string>) {
	await page.context().addCookies([{ name: 'lk_ui', value: prefs(extra), url: appOrigin() }]);
}

export async function leads(page: Page, extra: Record<string, string>) {
	await setPrefs(page, extra);
	await signInAsTier(page, {
		tier: 'tenant-admin',
		permissions: ['tenant.admin', 'crm.leads.read', 'crm.leads.manage']
	});
	await registerMock({
		method: 'GET',
		path: '/api/v1/crm/leads',
		status: 200,
		body: {
			items: [
				LEAD('00000000-0000-4000-8000-0000000000c1', 'Lead A'),
				LEAD('00000000-0000-4000-8000-0000000000c2', 'Lead B')
			],
			has_more: false,
			sort: 'created:desc'
		}
	});
	await registerMock(LEAD_OWNER_NAMES);
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto('/leads/all');
	await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
	await expect(page.getByTestId('leads-list').getByText('Lead A')).toBeVisible();
}

/**
 * Two rows ticked, so the bulk bar is up. Since the Leads rebuild (lane B: ListPane rows, no row checkboxes) no app
 * list ticks rows; the shell fixture (`/styleguide/shell`, with the real top bar, dock, tab bar and bulk bar) is the
 * one surface that raises it. The `lk_ui` look set for the page carries over (the same materials).
 */
export async function tickBulkRows(page: Page) {
	await page.goto('/styleguide/shell?apps=all&bar=1');
	await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
	await page.getByLabel('Select row A').check();
	await page.getByLabel('Select row B').check();
	// the desktop bar says "2 selected"; the phone's, in the tab bar's place, "Selected: 2"
	await expect(page.getByText(/^(2 selected|Selected: 2)$/)).toBeVisible();
}

/** The first lead of `leads()` opened beside the list, and its Edit sheet open (an edit sheet on the desktop). */
export async function openLeadEditSheet(page: Page) {
	const lead = LEAD('00000000-0000-4000-8000-0000000000c1', 'Lead A');
	await registerMock({
		method: 'GET',
		path: `/api/v1/crm/leads/${lead.id}`,
		status: 200,
		body: lead
	});
	await registerMock({
		method: 'GET',
		path: `/api/v1/crm/leads/${lead.id}/calls`,
		status: 200,
		body: { items: [], has_more: false }
	});
	await page
		.getByTestId('leads-list')
		.getByRole('link', { name: /^Lead A/ })
		.click();
	await expect(page.getByTestId('lead-detail')).toBeVisible();
	await page.getByTestId('lead-detail').getByRole('button', { name: 'Edit', exact: true }).click();
	await expect(page.locator('[data-slot="sheet-content"]')).toBeVisible();
}

export type Paint = { filter: string; alpha: number };

/** Computed backdrop-filter and the alpha of the computed background colour. */
export function paint(loc: Locator): Promise<Paint> {
	return loc.first().evaluate((el) => {
		const cs = getComputedStyle(el);
		const filter =
			cs.backdropFilter || (cs as unknown as Record<string, string>).webkitBackdropFilter || 'none';
		const bg = cs.backgroundColor;
		let alpha = 1;
		const slash = /\/\s*([\d.]+%?)\s*\)$/.exec(bg);
		const comma = /^rgba?\(([^)]*)\)$/.exec(bg);
		if (slash) alpha = slash[1].endsWith('%') ? parseFloat(slash[1]) / 100 : parseFloat(slash[1]);
		else if (comma && comma[1].split(',').length === 4) alpha = parseFloat(comma[1].split(',')[3]);
		return { filter, alpha };
	});
}

export const glass = (p: Paint, what: string) => {
	expect(p.filter, `${what} backdrop-filter`).not.toBe('none');
	expect(p.filter, what).toContain('blur(');
	expect(p.alpha, `${what} fill alpha`).toBeLessThan(0.9);
	expect(p.alpha, `${what} fill alpha`).toBeGreaterThan(0.5);
};
/** Milk (menus, dialogs, sheets, toasts): near-opaque and never blurred, so no backdrop filter at all. */
export const milk = (p: Paint, what: string) => {
	expect(p.filter, `${what} backdrop-filter`).toBe('none');
	expect(p.alpha, `${what} fill alpha`).toBeGreaterThanOrEqual(0.94);
};
export const opaque = (p: Paint, what: string) => {
	expect(p.filter, `${what} backdrop-filter`).toBe('none');
	expect(p.alpha, `${what} fill alpha`).toBe(1);
};

/**
 * Opens the user menu, the command palette (a dialog) or the Look and feel panel (a milk dialog, from the user
 * menu) and returns its content.
 */
export async function overlay(page: Page, kind: 'menu' | 'dialog' | 'look') {
	if (kind === 'menu') {
		await page.getByRole('button', { name: 'User menu' }).click();
		const m = page.locator('[data-slot="dropdown-menu-content"]');
		await expect(m).toBeVisible();
		return m;
	}
	if (kind === 'dialog') {
		await page.keyboard.press('Control+k');
		const d = page.locator('[data-slot="dialog-content"]');
		await expect(d).toBeVisible();
		return d;
	}
	await openLookAndFeel(page);
	return page.getByRole('dialog', { name: 'Look and feel' });
}

/**
 * The user menu's "Look and feel…" entry (the phone's is in the tab bar's More sheet), open and at rest: its zoom-in
 * has ended, so a click inside is not held back waiting for a moving target and Escape closes a panel that is open
 * (in WebKit on Linux, which paints in software, the opening frames of the Home took seconds).
 */
export async function openLookAndFeel(page: Page) {
	await page.getByRole('button', { name: 'User menu' }).click();
	await page.getByRole('menuitem', { name: 'Look and feel…' }).click();
	await expect(page.getByRole('dialog', { name: 'Look and feel' })).toBeVisible();
	await animationsEnded(page);
}
