import { expect, test, type Page } from './helpers/test';
import { HOME_GREETING, signInAsTier, type SignInOpts } from './helpers/sign-in';
import { listMockCalls, registerMock } from './helpers/mock';
import { homeSummaryAtCaps } from '../support/home-fixtures';
import {
	expectScreenFits,
	expectScreenReachable,
	FIT_SCREENS,
	SHORT_SCREENS
} from './helpers/screens';

/**
 * Home (/home), per role, against the mock's Go answers (`tests/support/home-fixtures.ts`, registered by the
 * sign-in for the Home the caller gets): the cards each Home draws, the campus pin that opens its station card,
 * the choice between the world and the widgets, the quiet empty Home (Go answers 200 with `widgets: {}`), and the
 * dashboard fit (below).
 */

const OWNER: SignInOpts = { tier: 'tenant-admin', permissions: ['tenant.admin'] };
// the dispatch desk: the office Home (Go: dispatch.consignment_notes.read opens the route)
const OFFICE: SignInOpts = {
	tier: 'tenant-user',
	permissions: ['dispatch.consignment_notes.read']
};
const REP: SignInOpts = { tier: 'tenant-user', permissions: ['crm.leads.read'] };
const ACCOUNTS: SignInOpts = { tier: 'tenant-user', permissions: ['orders.payments.read'] };
// the same desks reading Purchase too (the Purchase card is theirs as well)
const OFFICE_BUYER: SignInOpts = {
	tier: 'tenant-user',
	permissions: ['dispatch.consignment_notes.read', 'purchase.orders.read']
};
const ACCOUNTS_BUYER: SignInOpts = {
	tier: 'tenant-user',
	permissions: ['orders.payments.read', 'purchase.bills.read']
};

// The greeting can be on screen before every card is (a busy browser, a parallel run, showed part of the list): the
// lists below are polled until they settle, not sampled once.
const cards = (page: Page) =>
	page.locator('[data-widget]').evaluateAll((els) => els.map((e) => e.getAttribute('data-widget')));

async function home(page: Page, who: SignInOpts) {
	await signInAsTier(page, who);
	await expect(page.getByRole('heading', { level: 1, name: HOME_GREETING })).toBeVisible();
}

test.describe('Home per role', () => {
	test('the owner gets the campus, Today and the rest, in the reference order', async ({
		page
	}) => {
		await home(page, OWNER);
		await expect(page.locator('[data-widget="campus"]')).toBeVisible();
		await expect
			.poll(() => cards(page))
			.toEqual([
				'campus',
				'today',
				'approvals',
				'payments_age',
				'sales_target',
				'orders_month',
				'purchase',
				'data_completeness',
				'top_products',
				'team_performance',
				'recent_activity'
			]);
	});

	test('an approval opens its request in the approver queue, and View all opens the queue, never the Team list', async ({
		page
	}) => {
		await home(page, OWNER);
		const card = page.locator('[data-widget="approvals"]');
		await expect(
			card.getByRole('link', { name: 'View all 2, Approvals waiting', exact: true })
		).toHaveAttribute('href', '/approvals/queue/permissions');
		await expect(card.locator('a', { hasText: 'Amit Deshmukh' })).toHaveAttribute(
			'href',
			/\/approvals\/queue\/permissions\/[0-9a-f-]{36}$/
		);
		// the owner's Today lists its first five kinds (the approval lines among the rest, each to its own queue, are
		// counted under the rows: the approvals card holds the requests)
		await expect(page.locator('[data-widget="today"]')).toContainText('6 more to do');
	});

	test('"N more to do" opens the whole Today list in a sheet, and Escape gives the focus back', async ({
		page
	}) => {
		await home(page, OWNER);
		const today = page.locator('[data-widget="today"]');
		const rowsOnCard = await today.locator('a[href]').count();
		const more = today.getByRole('button', { name: '6 more to do' });
		await more.click();
		const sheet = page.getByRole('dialog', { name: 'To do today' });
		await expect(sheet).toBeVisible();
		// nothing is hidden: the sheet lists the card's rows and the six more
		await expect(sheet.locator('a[href]')).toHaveCount(rowsOnCard + 6);
		await page.keyboard.press('Escape');
		await expect(sheet).toBeHidden();
		await expect(more).toBeFocused();
	});

	test("the owner's Purchase card counts what waits on a supplier, each counter opening its section", async ({
		page
	}) => {
		await home(page, OWNER);
		const card = page.locator('[data-widget="purchase"]');
		await expect(card.locator('a', { hasText: '2 purchase orders are late' })).toHaveAttribute(
			'href',
			'/purchase/orders'
		);
		await expect(
			card.locator('a', { hasText: '1 bill is held for a rate difference' })
		).toHaveAttribute('href', '/purchase/bills');
		// "View all" opens the app where the dock does (its first section the caller may open)
		await expect(
			card.getByRole('link', { name: 'View all, Purchase', exact: true })
		).toHaveAttribute('href', '/purchase/orders');
	});

	test("the owner's month against its target sits with the money", async ({ page }) => {
		await home(page, OWNER);
		await expect(page.locator('[data-lane="1"] [data-widget="sales_target"]')).toContainText(
			'Sales against target'
		);
	});

	test('a campus pin opens its station card, and pressing it again closes it', async ({ page }) => {
		await home(page, OWNER);
		const dispatch = page.getByRole('button', { name: /^Dispatch,/ });
		await dispatch.click();
		await expect(page.locator('.peek')).toContainText('Mahalaxmi Medical');
		await expect(dispatch).toHaveAttribute('aria-pressed', 'true');
		await dispatch.click();
		await expect(page.locator('.peek')).toHaveCount(0);
	});

	test('"Widgets only" takes the campus away and keeps the cards', async ({ page }) => {
		await home(page, OWNER);
		await page.getByTestId('home-view').getByText('Widgets only').click();
		await expect(page.locator('[data-widget="campus"]')).toHaveCount(0);
		await expect(page.locator('[data-widget="today"]')).toBeVisible();
	});

	test('the office gets the control room, packing count and the vans, by docket number', async ({
		page
	}) => {
		await home(page, OFFICE);
		await expect
			.poll(() => cards(page))
			.toEqual(['campus', 'today', 'on_the_road', 'packing_progress', 'stock_alerts']);
		const packing = page.locator('[data-widget="packing_progress"]');
		await expect(packing).toContainText('9 of 16');
		await expect(packing).not.toContainText('Nothing to pack');
		await expect(page.locator('[data-widget="on_the_road"]')).toContainText(
			'CN-5507 · Sanjivani Medicals'
		);
	});

	test('a field rep gets the next visit, follow-ups, reminders and orders, and no world switch', async ({
		page
	}) => {
		await home(page, REP);
		await expect
			.poll(() => cards(page))
			.toEqual(['next_visit', 'today', 'my_reminders', 'follow_ups', 'target', 'my_orders']);
		await expect(page.locator('[data-widget="my_reminders"]')).toContainText(
			'Callback · Confirm the Azee 250 order'
		);
		await expect(page.getByTestId('home-view')).toHaveCount(0);
		// the reminders card asks Go for the rows it draws (RR2-M3), and names no count Go did not send
		const reads = (await listMockCalls()).filter((c) => c.path === '/api/v1/crm/reminders');
		expect(reads.length).toBeGreaterThan(0);
		for (const read of reads) expect(new URLSearchParams(read.query).get('page_size')).toBe('2');
		await expect(page.locator('[data-widget="my_reminders"]')).not.toContainText(/\d+\+? open/);
	});

	test('accounts gets its cards, the cheque register among them, and no world switch', async ({
		page
	}) => {
		await home(page, ACCOUNTS);
		await expect
			.poll(() => cards(page))
			.toEqual([
				'payments_age',
				'cheques',
				'payment_reminders',
				'today',
				'collections',
				'invoices_to_raise'
			]);
		await expect(page.getByTestId('home-view')).toHaveCount(0);
	});

	test('a member who reads Purchase gets the Purchase card on their Home; one who does not, none', async ({
		page
	}) => {
		await home(page, ACCOUNTS_BUYER);
		await expect(page.locator('[data-widget="purchase"]')).toContainText('Purchase');
		await home(page, OFFICE);
		await expect(page.locator('[data-widget="campus"]')).toBeVisible();
		await expect(page.locator('[data-widget="purchase"]')).toHaveCount(0);
	});

	test('LeadKart staff get the company counts', async ({ page }) => {
		await home(page, { tier: 'platform-super' });
		// the tiles' hints are theirs alone (the dock also says "Companies")
		await expect(page.getByText('All signed up')).toBeVisible();
		await expect(page.getByText('Needs an operator')).toBeVisible();
		await expect(page.locator('[data-widget]')).toHaveCount(0);
	});

	test('a member who may see no widget gets the quiet empty Home, never an alert', async ({
		page
	}) => {
		await home(page, { tier: 'tenant-user' });
		await expect(page.getByText('Nothing to show yet')).toBeVisible();
		await expect(page.getByRole('alert')).toHaveCount(0);
	});
});

/**
 * Home is a dashboard (owner ruling 2026-11-28; the one exception to "no document scroll"): the first screen shows the
 * world and the role's most important cards WHOLE at every FIT_SCREENS size (from 1280 x 768 up; below it, at
 * SHORT_SCREENS, the Home scrolls with every control reachable), no card ever clips or scrolls inside,
 * the rest follows below at its natural height, and at 1920 x 945 (FHD at 100%) the whole Home fits with no scroll,
 * the owner's excepted (owner ruling 2026-12-03): its best sellers and its activity follow the first screen, so its
 * page scrolls at FHD.
 */
test.describe('Home fits the screen', () => {
	// every Home, and the owner's widgets-only view; `first` is how many cards say `data-first-screen`
	const HOMES = [
		['owner', OWNER, 3, false, 'owner'],
		['owner widgets only', OWNER, 2, true, 'owner'],
		['office', OFFICE, 3, false, 'office'],
		['rep', REP, 4, false, 'rep'],
		['accounts', ACCOUNTS, 4, false, 'accounts'],
		// the same Homes with the Purchase card too (a godown or purchase desk; accounts paying suppliers)
		['office with Purchase', OFFICE_BUYER, 3, false, 'office'],
		['accounts with Purchase', ACCOUNTS_BUYER, 4, false, 'accounts']
	] as const;

	/** The Home answered with every list at Go's cap (a busy company), then read again. */
	async function busy(page: Page, kind: 'owner' | 'office' | 'rep' | 'accounts') {
		await registerMock({
			method: 'GET',
			path: '/api/v1/home/summary',
			status: 200,
			body: homeSummaryAtCaps(kind)
		});
		await page.reload();
		await expect(page.getByRole('heading', { level: 1, name: HOME_GREETING })).toBeVisible();
		await expect(page.locator('[data-widget] [data-slot="skeleton"]')).toHaveCount(0);
	}

	async function open(page: Page, who: SignInOpts, widgetsOnly: boolean, first: number) {
		await home(page, who);
		if (widgetsOnly) await page.getByTestId('home-view').getByText('Widgets only').click();
		await expect(page.locator('[data-first-screen]')).toHaveCount(first);
		// the rep's reminders arrive on their own read: wait for their rows, so every card is at its final height
		await expect(page.locator('[data-widget] [data-slot="skeleton"]')).toHaveCount(0);
	}

	/** Each first-screen card's edges against the screen's visible box (the one scroller, between bar and dock). */
	const firstScreenOutside = (page: Page) =>
		page.evaluate(() => {
			const screen = document.querySelector('[data-shell="screen"]')!.getBoundingClientRect();
			return [...document.querySelectorAll<HTMLElement>('[data-first-screen]')]
				.filter((card) => {
					const r = card.getBoundingClientRect();
					return r.top < screen.top || r.bottom > screen.bottom + 0.5;
				})
				.map((card) => card.dataset.widget);
		});

	/** Cards whose content is cut or scrolls inside them (a card is as tall as what it holds). */
	const clippedCards = (page: Page) =>
		page.evaluate(() =>
			[...document.querySelectorAll<HTMLElement>('[data-widget]')]
				.filter((c) => c.scrollHeight > c.clientHeight + 1 || c.scrollWidth > c.clientWidth + 1)
				.map((c) => c.dataset.widget)
		);

	// the owner's Home scrolls at FHD (its best sellers and activity follow the first screen); every other Home fits
	const SCROLLS_AT_FHD = new Set<string>(['owner', 'owner widgets only']);

	for (const [name, who, first, widgetsOnly, kind] of HOMES) {
		for (const screen of FIT_SCREENS) {
			test(`${name} at ${screen.name}: the first screen shows its cards whole, and no card clips`, async ({
				page
			}) => {
				await page.setViewportSize({ width: screen.width, height: screen.height });
				await open(page, who, widgetsOnly, first);
				await expect.poll(() => firstScreenOutside(page)).toEqual([]);
				await expect.poll(() => clippedCards(page)).toEqual([]);
				const sideways = await page.evaluate(() => {
					const s = document.querySelector('[data-shell="screen"]')!;
					return s.scrollWidth - s.clientWidth;
				});
				expect(sideways, 'no sideways scroll').toBeLessThanOrEqual(0);
			});
		}

		// below the floor the Home scrolls like any page: every card whole, nothing sideways, every control reachable
		for (const screen of SHORT_SCREENS) {
			test(`${name} at ${screen.name}: below the floor the Home scrolls, no card clips, every control is reachable`, async ({
				page
			}) => {
				await page.setViewportSize({ width: screen.width, height: screen.height });
				await open(page, who, widgetsOnly, first);
				await expectScreenReachable(page, page.locator('[data-first-screen]').first());
				await expect.poll(() => clippedCards(page)).toEqual([]);
			});
		}

		if (!SCROLLS_AT_FHD.has(name))
			test(`${name} at 1920 x 945 (FHD at 100%): the whole Home fits with no scroll`, async ({
				page
			}) => {
				await page.setViewportSize({ width: 1920, height: 945 });
				await open(page, who, widgetsOnly, first);
				await expectScreenFits(page, page.locator('[data-first-screen]').first());
			});

		// FA-I3: the fit must not depend on the fixture's thin lists. Go sends every list at HomeListRows (two) and each
		// list card ends with "View all"; at those caps the first screen stays whole and nothing clips on every Home, and
		// the whole Home fits at FHD on every Home, the owner's and the office's included.
		for (const screen of FIT_SCREENS) {
			test(`${name} at ${screen.name} with every list at Go's cap: the first screen shows its cards whole, and no card clips`, async ({
				page
			}) => {
				await page.setViewportSize({ width: screen.width, height: screen.height });
				await open(page, who, widgetsOnly, first);
				await busy(page, kind);
				if (widgetsOnly) await page.getByTestId('home-view').getByText('Widgets only').click();
				await expect.poll(() => firstScreenOutside(page)).toEqual([]);
				await expect.poll(() => clippedCards(page)).toEqual([]);
			});
		}

		if (!SCROLLS_AT_FHD.has(name))
			test(`${name} at 1920 x 945 with every list at Go's cap: the whole Home still fits with no scroll`, async ({
				page
			}) => {
				await page.setViewportSize({ width: 1920, height: 945 });
				await open(page, who, widgetsOnly, first);
				await busy(page, kind);
				if (widgetsOnly) await page.getByTestId('home-view').getByText('Widgets only').click();
				await expectScreenFits(page, page.locator('[data-first-screen]').first());
			});
	}

	// nothing is clipped: the Today titles and the ageing labels show their words whole on the smallest screen (a
	// title wraps to a second line before it is cut; an ageing label is the range alone)
	for (const [name, who, first, widgetsOnly, kind] of HOMES) {
		test(`${name} at 1280 x 585 with every list at Go's cap: no title or label is cut short`, async ({
			page
		}) => {
			await page.setViewportSize({ width: 1280, height: 585 });
			await open(page, who, widgetsOnly, first);
			await busy(page, kind);
			if (widgetsOnly) await page.getByTestId('home-view').getByText('Widgets only').click();
			const cut = await page.evaluate(() =>
				[
					...document.querySelectorAll<HTMLElement>(
						'[data-widget] [data-part="title"], [data-widget] [data-meter-layout] > span:first-child'
					)
				]
					.filter(
						(el) => el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1
					)
					.map((el) => el.textContent?.trim())
			);
			expect(cut).toEqual([]);
		});
	}

	// the small panels: 1366 x 768 at 125% (1093 x 614 CSS px) and a phone: nothing clips, nothing scrolls sideways,
	// no title or label is cut (the page scrolls)
	for (const small of [
		{ name: '1366 x 768 at 125%', width: 1093, height: 614 },
		{ name: 'a phone', width: 390, height: 844 }
	]) {
		for (const [name, who, , widgetsOnly, kind] of HOMES) {
			test(`${name} on ${small.name} with every list at Go's cap: no card clips, nothing is cut, no sideways scroll`, async ({
				page
			}) => {
				await page.setViewportSize({ width: small.width, height: small.height });
				await home(page, who);
				await busy(page, kind);
				if (widgetsOnly) await page.getByTestId('home-view').getByText('Widgets only').click();
				await expect.poll(() => clippedCards(page)).toEqual([]);
				const sideways = await page.evaluate(() => {
					const s = document.querySelector('[data-shell="screen"]')!;
					return s.scrollWidth - s.clientWidth;
				});
				expect(sideways, 'no sideways scroll').toBeLessThanOrEqual(0);
			});
		}
	}

	// the owner's Home scrolls at FHD, and what follows the first screen is reachable: the best sellers and the
	// activity stand below it, whole
	test('the owner at 1920 x 945: the best sellers and the activity follow the first screen, whole', async ({
		page
	}) => {
		await page.setViewportSize({ width: 1920, height: 945 });
		await open(page, OWNER, false, 3);
		for (const key of ['top_products', 'recent_activity']) {
			const card = page.locator(`[data-widget="${key}"]`);
			await card.scrollIntoViewIfNeeded();
			await expect(card).toBeVisible();
			await expect(card).not.toHaveAttribute('data-first-screen');
		}
		await expect.poll(() => clippedCards(page)).toEqual([]);
	});

	// the station card stands beside the drawing and the pins simplify as it shrinks: at every sample, with the card
	// open, each pin is on screen and nothing (the card, another pin) lies over it
	for (const screen of FIT_SCREENS) {
		test(`every campus pin is in sight and in reach with the station card open at ${screen.name}`, async ({
			page
		}) => {
			await page.setViewportSize({ width: screen.width, height: screen.height });
			await home(page, OWNER);
			await expect(page.locator('.peek')).toBeVisible();
			const pins = page.locator('.pin');
			await expect(pins).toHaveCount(6);
			for (const pin of await pins.all()) {
				await expect(pin).toBeInViewport({ ratio: 1 });
				const onTop = await pin.evaluate((el) => {
					const r = el.getBoundingClientRect();
					const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
					return hit !== null && el.contains(hit);
				});
				expect(onTop, `${await pin.getAttribute('aria-label')} is covered`).toBe(true);
			}
		});
	}
});
