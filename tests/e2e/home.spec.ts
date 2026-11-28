import { expect, test, type Page } from './helpers/test';
import { HOME_GREETING, signInAsTier, type SignInOpts } from './helpers/sign-in';
import { resetMock } from './helpers/mock';
import { expectScreenFits, FIT_SCREENS } from './helpers/screens';

/**
 * Home (/home), per role, against the mock's Go answers (`tests/support/home-fixtures.ts`, registered by the
 * sign-in for the Home the caller gets): the cards each Home draws, the campus pin that opens its station card,
 * the choice between the world and the widgets, the quiet empty Home (Go answers 200 with `widgets: {}`), and the screen
 * fit over every FIT_SCREENS sample (the shell's one scroller does not scroll).
 */

const OWNER: SignInOpts = { tier: 'tenant-admin', permissions: ['tenant.admin'] };
// the dispatch desk: the office Home (Go: dispatch.consignment_notes.read opens the route)
const OFFICE: SignInOpts = {
	tier: 'tenant-user',
	permissions: ['dispatch.consignment_notes.read']
};
const REP: SignInOpts = { tier: 'tenant-user', permissions: ['crm.leads.read'] };
const ACCOUNTS: SignInOpts = { tier: 'tenant-user', permissions: ['orders.payments.read'] };

// The greeting can be on screen before every card is (a busy browser, a parallel run, showed part of the list): the
// lists below are polled until they settle, not sampled once.
const cards = (page: Page) =>
	page.locator('[data-widget]').evaluateAll((els) => els.map((e) => e.getAttribute('data-widget')));

async function home(page: Page, who: SignInOpts) {
	await signInAsTier(page, who);
	await expect(page.getByRole('heading', { level: 1, name: HOME_GREETING })).toBeVisible();
}

test.describe('Home per role', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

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
				'payments_age',
				'approvals',
				'top_products',
				'team_performance',
				'orders_month',
				'recent_activity'
			]);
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
			.toEqual(['campus', 'today', 'packing_progress', 'stock_alerts', 'on_the_road']);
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
			.toEqual(['next_visit', 'follow_ups', 'my_reminders', 'my_orders']);
		await expect(page.locator('[data-widget="my_reminders"]')).toContainText(
			'Callback · Confirm the Azee 250 order'
		);
		await expect(page.getByTestId('home-view')).toHaveCount(0);
	});

	test('accounts gets its five cards and no world switch', async ({ page }) => {
		await home(page, ACCOUNTS);
		await expect
			.poll(() => cards(page))
			.toEqual(['payments_age', 'collections', 'today', 'invoices_to_raise', 'payment_reminders']);
		await expect(page.getByTestId('home-view')).toHaveCount(0);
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

test.describe('Home fits the screen', () => {
	// every Home, and the owner's widgets-only view (its cards take the campus's room), at every sample
	for (const [name, who, first, widgetsOnly] of [
		['owner', OWNER, 'campus', false],
		['owner widgets only', OWNER, 'today', true],
		['office', OFFICE, 'campus', false],
		['rep', REP, 'my_reminders', false],
		['accounts', ACCOUNTS, 'payment_reminders', false]
	] as const) {
		for (const screen of FIT_SCREENS) {
			test(`${name} at ${screen.name}: the screen does not scroll`, async ({ page }) => {
				await resetMock();
				await page.setViewportSize({ width: screen.width, height: screen.height });
				await home(page, who);
				if (widgetsOnly) await page.getByTestId('home-view').getByText('Widgets only').click();
				await expect(page.locator(`[data-widget="${first}"]`)).toBeVisible();
				await expectScreenFits(page);
			});
		}
	}

	// the station card stands beside the drawing and the pins simplify as it shrinks: at every sample, with the card
	// open, each pin is on screen and nothing (the card, another pin) lies over it
	for (const screen of FIT_SCREENS) {
		test(`every campus pin is in sight and in reach with the station card open at ${screen.name}`, async ({
			page
		}) => {
			await resetMock();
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
