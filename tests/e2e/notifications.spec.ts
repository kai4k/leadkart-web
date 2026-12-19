import type { Page } from '@playwright/test';
import { expect, settle, test } from './helpers/test';
import { listMockCalls, registerMock, registerMocks, registerOutOfContract } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { FIT_SCREENS, SHORT_SCREENS } from './helpers/screens';
import { tabBarMore } from './helpers/shell';
import { animationsEnded } from './helpers/settle';
import { effectivePermissions } from '../support/go-personas';
import { LEAD, LEAD_OWNER_NAMES } from './helpers/materials';
import {
	LEAD_ID,
	NOTIFICATIONS,
	ago,
	answersDismiss,
	answersRead,
	inboxPage,
	notice,
	unreadCount
} from './helpers/notification-fixtures';

/**
 * The notification inbox: the bell's unread count (one cheap read, again after a write), the glass overlay it opens,
 * the notices newest first under their business day with keyset paging, mark read by opening, dismiss, Mark all
 * read, the category -> page map, and a category this build has never heard of. Every body is a Go answer.
 */

const bell = (page: Page) => page.getByRole('button', { name: /^Notifications/ });
const inbox = (page: Page) => page.getByRole('dialog', { name: 'Notifications' });
const writes = async () =>
	(await listMockCalls()).filter((c) => c.method === 'POST' && c.path.startsWith(NOTIFICATIONS));

/** How far the one scroller overflows its box, down and sideways. */
const screenOverflow = (page: Page) =>
	page.evaluate(() => {
		const s = document.querySelector('[data-shell="screen"]')!;
		return { block: s.scrollHeight - s.clientHeight, inline: s.scrollWidth - s.clientWidth };
	});

/** The Leads app's own list read, for a case that navigates to it (its content is not what the case is about). */
const leadsList = (items: ReturnType<typeof LEAD>[] = []) => ({
	method: 'GET' as const,
	path: '/api/v1/crm/leads',
	status: 200,
	body: { items, has_more: false, sort: 'created:desc' }
});

const countReads = async () =>
	(await listMockCalls()).filter((c) => c.method === 'GET' && c.path.endsWith('/unread-count'))
		.length;

const listReads = async () =>
	(await listMockCalls()).filter((c) => c.method === 'GET' && c.path === NOTIFICATIONS).length;

/** What a tenant admin holds, less the inbox permissions a test names. */
const withoutInbox = (...lacking: string[]) =>
	effectivePermissions({ permissions: ['tenant.admin'] }).filter((p) => !lacking.includes(p));

async function signedIn(
	page: Page,
	mocks: Parameters<typeof registerMocks>[0] = [],
	effective?: string[]
) {
	await signInAsTier(page, {
		tier: 'tenant-admin',
		permissions: ['tenant.admin'],
		effective_permissions: effective
	});
	// the sign-in's own landing has read the count (0): that read must not use up a fixture meant for the next load
	await page.waitForLoadState('networkidle');
	await registerMocks(mocks);
	await page.goto('/home');
	await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
}

test.describe('the bell', () => {
	test('shows how many are unread and names them for assistive tech, silently on a page load', async ({
		page
	}) => {
		await signedIn(page, [unreadCount(3), inboxPage([notice(1)])]);
		await expect(bell(page)).toHaveAccessibleName('Notifications, 3 new');
		await expect(bell(page).locator('[data-slot="badge"]')).toHaveText('3');
		// the count a load reads is not announced (the badge itself is hidden from assistive tech)
		await expect(page.getByRole('status').filter({ hasText: 'Notifications' })).toHaveCount(0);
	});

	test('has no badge with nothing unread, and re-reads the count on navigation once it is stale', async ({
		page
	}) => {
		await signedIn(page, [unreadCount(0), leadsList(), LEAD_OWNER_NAMES]);
		await expect(bell(page)).toHaveAccessibleName('Notifications');
		await expect(bell(page).locator('[data-slot="badge"]')).toHaveCount(0);
		const reads = await countReads();
		// time passing inside the 30 s staleTime reads nothing (the minute's poll is notifications-poll.spec.ts)
		await page.clock.fastForward(20_000);
		await page.waitForTimeout(500);
		expect(await countReads()).toBe(reads);
		// past the staleTime and short of the minute: stale, and not yet polled
		await page.clock.fastForward(11_000);
		// a client-side navigation while it is stale reads it once
		await page
			.locator('[data-shell="dock"]')
			.getByRole('link', { name: /^Leads/ })
			.click();
		await page.waitForURL(/\/leads/);
		await expect.poll(countReads).toBe(reads + 1);
		// and a second one straight after finds it fresh: no read
		await page.locator('[data-shell="dock"]').getByRole('link', { name: /^Home/ }).click();
		await page.waitForURL(/\/home/);
		// the navigation's calls have all reached the mock (its call count stopped moving): a read would be one of them
		await settle(page.context());
		expect(await countReads()).toBe(reads + 1);
	});

	test('a count that rises while the person works is picked up on navigation and said politely', async ({
		page
	}) => {
		await signedIn(page, [unreadCount(5), unreadCount(2, 1), leadsList(), LEAD_OWNER_NAMES]);
		await expect(bell(page)).toHaveAccessibleName('Notifications, 2 new');
		await page.clock.fastForward(31_000);
		await page
			.locator('[data-shell="dock"]')
			.getByRole('link', { name: /^Leads/ })
			.click();
		await expect(bell(page)).toHaveAccessibleName('Notifications, 5 new');
		await expect(page.getByRole('status').filter({ hasText: 'Notifications, 5 new' })).toHaveCount(
			1
		);
	});

	test('a caller without the inbox permission gets an inert bell and no read', async ({ page }) => {
		await signedIn(page, [unreadCount(3)], withoutInbox('notifications.inbox.read'));
		await expect(bell(page)).toBeDisabled();
		expect(await countReads()).toBe(0);
	});

	test('opens with the keyboard, is a named dialog, and hands focus back on Escape', async ({
		page
	}) => {
		await signedIn(page, [unreadCount(1), inboxPage([notice(1)])]);
		await bell(page).focus();
		await page.keyboard.press('Enter');
		await expect(inbox(page)).toBeVisible();
		await expect(
			inbox(page).getByRole('heading', { level: 2, name: 'Notifications' })
		).toBeVisible();
		await page.keyboard.press('Escape');
		await expect(inbox(page)).toBeHidden();
		await expect(bell(page)).toBeFocused();
	});
});

test.describe('the inbox', () => {
	test('lists notices newest first, a heading per business day, unread ones said in words', async ({
		page
	}) => {
		await signedIn(page, [
			unreadCount(2),
			inboxPage([
				notice(1, {
					category: 'lead_assigned',
					title: 'A new lead was assigned to you',
					target: { kind: 'lead', id: LEAD_ID }
				}),
				notice(2, { category: 'order_confirmed', title: 'Order confirmed', created_at: ago(0.01) }),
				notice(3, {
					category: 'stock_expiring',
					state: 'read',
					created_at: ago(24),
					target: { kind: 'batch', id: LEAD_ID }
				})
			])
		]);
		await bell(page).click();
		await expect(inbox(page).getByRole('heading', { level: 3 })).toHaveText(['Today', 'Yesterday']);
		const rows = inbox(page).getByRole('listitem');
		await expect(rows).toHaveCount(3);
		await expect(rows.nth(0)).toContainText('Unread: A new lead was assigned to you');
		await expect(rows.nth(2)).not.toContainText('Unread');
		// a notice with a record opens it: a lead, in the Leads app
		await expect(rows.nth(0).getByRole('link')).toHaveAttribute('href', `/leads/${LEAD_ID}`);
		await expect(rows.nth(2).getByRole('link')).toHaveAttribute('href', '/inventory/expiring');
	});

	test('older notices come by keyset as the list ends: the cursor goes back, nothing is fetched twice', async ({
		page
	}) => {
		await signedIn(page, [
			unreadCount(1),
			inboxPage([notice(1, { title: 'Newest notice' })], { nextCursor: 'c2' }),
			inboxPage([notice(2, { title: 'An older notice', created_at: ago(30) })], { cursor: 'c2' })
		]);
		await bell(page).click();
		// a short list ends in view, so the next page is asked for without a click
		await expect(inbox(page).getByText('An older notice')).toBeVisible();
		await expect(inbox(page).getByText('Newest notice')).toBeVisible();
		await expect(inbox(page).getByRole('button', { name: 'Show older' })).toHaveCount(0);
		const lists = (await listMockCalls()).filter(
			(c) => c.method === 'GET' && c.path === NOTIFICATIONS
		);
		expect(lists.map((c) => c.query)).toEqual(['', '?cursor=c2']);
	});

	test('opening a notice reads it, and the badge follows', async ({ page }) => {
		await signedIn(page, [
			answersRead(1),
			unreadCount(1),
			unreadCount(2, 1),
			inboxPage([
				notice(1, {
					category: 'lead_assigned',
					title: 'A new lead was assigned to you',
					target: { kind: 'lead', id: LEAD_ID }
				}),
				notice(2, { category: 'order_confirmed', title: 'Order confirmed' })
			])
		]);
		await expect(bell(page)).toHaveAccessibleName('Notifications, 2 new');
		// the leads page is not what this case is about: the click is kept from leaving /home
		await page.evaluate(() =>
			window.addEventListener(
				'click',
				(e) => {
					if ((e.target as Element).closest('[data-part="inbox"] a')) e.preventDefault();
				},
				true
			)
		);
		await bell(page).click();
		await inbox(page)
			.getByRole('link', { name: /A new lead was assigned to you/ })
			.click();
		await expect
			.poll(async () => (await writes()).map((c) => c.path))
			.toEqual([`${NOTIFICATIONS}/00000000-0000-4000-8000-000000000701/read`]);
		await expect(bell(page)).toHaveAccessibleName('Notifications, 1 new');
	});

	test('a notice with no page of its own is a button that reads it and stays', async ({ page }) => {
		await signedIn(page, [
			answersRead(1),
			unreadCount(1),
			inboxPage([notice(1, { category: 'work_item_overdue', title: 'A task is overdue' })])
		]);
		await bell(page).click();
		await expect(inbox(page).getByRole('link')).toHaveCount(0);
		await inbox(page).getByRole('button', { name: 'Unread: A task is overdue' }).click();
		await expect.poll(async () => (await writes()).length).toBe(1);
		await expect(inbox(page)).toBeVisible();
	});

	test('dismiss removes the notice, says so politely and keeps focus in the overlay', async ({
		page
	}) => {
		await signedIn(page, [
			answersDismiss(1),
			unreadCount(1),
			inboxPage([notice(2, { title: 'Stays', state: 'read' })]),
			inboxPage([notice(1, { title: 'Goes away' }), notice(2, { title: 'Stays', state: 'read' })], {
				times: 1
			})
		]);
		await bell(page).click();
		await expect(inbox(page).getByText('Goes away')).toBeVisible();
		await inbox(page).getByRole('button', { name: 'Dismiss: Goes away' }).click();
		await expect(inbox(page).getByText('Goes away')).toHaveCount(0);
		await expect(inbox(page).getByText('Stays')).toBeVisible();
		await expect(
			inbox(page).getByRole('status').filter({ hasText: 'Notification dismissed' })
		).toHaveCount(1);
		await expect(inbox(page).getByRole('heading', { level: 2 })).toBeFocused();
		expect((await writes()).map((c) => c.path)).toEqual([
			`${NOTIFICATIONS}/00000000-0000-4000-8000-000000000701/dismiss`
		]);
		// the row left by projection: the list is not read again (only the badge is)
		expect(await listReads()).toBe(1);
	});

	test('dismissing a second notice is announced again, not swallowed as unchanged text', async ({
		page
	}) => {
		await signedIn(page, [
			answersDismiss(1),
			answersDismiss(2),
			unreadCount(2),
			inboxPage([notice(1, { title: 'First' }), notice(2, { title: 'Second' })])
		]);
		await bell(page).click();
		await expect(inbox(page).getByText('Second')).toBeVisible();
		// every non-empty text the live region took
		await page.evaluate(() => {
			const log: string[] = [];
			(window as unknown as { __said: string[] }).__said = log;
			const region = document.querySelector('[data-part="inbox"] p[role="status"]')!;
			new MutationObserver(() => {
				if (region.textContent) log.push(region.textContent);
			}).observe(region, { childList: true, characterData: true, subtree: true });
		});
		await inbox(page).getByRole('button', { name: 'Dismiss: First' }).click();
		await expect(inbox(page).getByText('First')).toHaveCount(0);
		await inbox(page).getByRole('button', { name: 'Dismiss: Second' }).click();
		await expect(inbox(page).getByText('Second')).toHaveCount(0);
		await expect
			.poll(() => page.evaluate(() => (window as unknown as { __said: string[] }).__said))
			.toEqual(['Notification dismissed', 'Notification dismissed']);
	});

	test('asks for the inbox as it is: Go leaves the dismissed out, so no filter is sent and none applied', async ({
		page
	}) => {
		await signedIn(page, [unreadCount(0), inboxPage([notice(1, { title: 'Still here' })])]);
		await bell(page).click();
		await expect(inbox(page).getByText('Still here')).toBeVisible();
		const lists = (await listMockCalls()).filter(
			(c) => c.method === 'GET' && c.path === NOTIFICATIONS
		);
		// no `include`, no `state`: the default answer is the one the inbox shows
		expect(lists.map((c) => c.query)).toEqual(['']);
	});

	test('Mark all read reads everything and clears the badge', async ({ page }) => {
		await signedIn(page, [
			unreadCount(0),
			unreadCount(2, 1),
			{
				method: 'POST',
				path: `${NOTIFICATIONS}/read-all`,
				status: 200,
				body: { marked_read: 2 }
			},
			inboxPage([notice(1, { state: 'read' }), notice(2, { state: 'read' })]),
			inboxPage([notice(1), notice(2)], { times: 1 })
		]);
		await expect(bell(page)).toHaveAccessibleName('Notifications, 2 new');
		await bell(page).click();
		await inbox(page).getByRole('button', { name: 'Mark all read' }).click();
		await expect(bell(page)).toHaveAccessibleName('Notifications');
		await expect(inbox(page).getByRole('button', { name: 'Mark all read' })).toBeDisabled();
		await expect(inbox(page).getByText('Unread:')).toHaveCount(0);
	});

	test('an empty inbox says so', async ({ page }) => {
		await signedIn(page, [unreadCount(0), inboxPage([])]);
		await bell(page).click();
		await expect(inbox(page).getByText("You're all caught up")).toBeVisible();
	});

	test('a category Go added after this build is a plain notice with no link, never a crash', async ({
		page
	}) => {
		await signedIn(page, [unreadCount(1)]);
		// not in the generated contract: Go is ahead of this build
		await registerOutOfContract({
			method: 'GET',
			path: NOTIFICATIONS,
			status: 200,
			body: {
				items: [
					{ ...notice(1, { title: 'A visit is due' }), category: 'visit_due' },
					notice(2, {
						title: 'A known one',
						category: 'order_delivered',
						target: { kind: 'order', id: LEAD_ID }
					})
				],
				has_more: false
			}
		});
		await bell(page).click();
		const rows = inbox(page).getByRole('listitem');
		await expect(rows).toHaveCount(2);
		await expect(rows.nth(0)).toContainText('A visit is due');
		await expect(rows.nth(0).getByRole('link')).toHaveCount(0);
		await expect(rows.nth(1).getByRole('link')).toHaveCount(1);
	});

	test('a caller who may read but not manage sees the notices, with no Dismiss, no Mark all read and no write', async ({
		page
	}) => {
		await signedIn(
			page,
			[
				unreadCount(1),
				inboxPage([notice(1, { category: 'work_item_overdue', title: 'A task is overdue' })])
			],
			withoutInbox('notifications.inbox.manage')
		);
		await bell(page).click();
		await expect(inbox(page).getByText('A task is overdue')).toBeVisible();
		await expect(inbox(page).getByRole('button', { name: /^Dismiss/ })).toHaveCount(0);
		await expect(inbox(page).getByRole('button', { name: 'Mark all read' })).toHaveCount(0);
		await inbox(page).getByRole('button', { name: 'Unread: A task is overdue' }).click();
		await page.waitForTimeout(500);
		expect(await writes()).toEqual([]);
	});

	test('opening a notice takes the person to its page, closes the overlay, and the read still lands', async ({
		page
	}) => {
		const lead = LEAD(LEAD_ID, 'Gupta Pharma');
		await signedIn(page, [
			answersRead(1),
			unreadCount(1),
			leadsList([lead]),
			LEAD_OWNER_NAMES,
			{ method: 'GET', path: `/api/v1/crm/leads/${LEAD_ID}`, status: 200, body: lead },
			{
				method: 'GET',
				path: `/api/v1/crm/leads/${LEAD_ID}/calls`,
				status: 200,
				body: { items: [], has_more: false }
			},
			inboxPage([
				notice(1, {
					category: 'lead_assigned',
					title: 'A new lead was assigned to you',
					target: { kind: 'lead', id: LEAD_ID }
				})
			])
		]);
		await bell(page).click();
		await inbox(page)
			.getByRole('link', { name: /A new lead was assigned to you/ })
			.click();
		await page.waitForURL(`**/leads/**/${LEAD_ID}`);
		await expect(inbox(page)).toBeHidden();
		await expect
			.poll(async () => (await writes()).map((c) => c.path))
			.toEqual([`${NOTIFICATIONS}/00000000-0000-4000-8000-000000000701/read`]);
	});

	test('a failed read keeps the bell and offers another try', async ({ page }) => {
		await signedIn(page, [unreadCount(1)]);
		await registerMock({
			method: 'GET',
			path: NOTIFICATIONS,
			status: 400,
			body: { error: 'invalid_request', message: 'bad request' }
		});
		await bell(page).click();
		await expect(inbox(page).getByText("Couldn't load your notifications")).toBeVisible();
		await expect(inbox(page).getByRole('button', { name: 'Try again' })).toBeVisible();
	});

	test('the kind chips narrow the loaded notices, by keyboard too, and read nothing more', async ({
		page
	}) => {
		await signedIn(page, [
			unreadCount(2),
			inboxPage([
				notice(1, { category: 'lead_assigned', title: 'A new lead was assigned to you' }),
				notice(2, { category: 'stock_expiring', title: 'Stock is expiring' })
			])
		]);
		await bell(page).click();
		const chips = inbox(page).getByRole('group', { name: 'Filter notifications by kind' });
		const rows = inbox(page).getByRole('listitem');
		await expect(rows).toHaveCount(2);
		const reads = await listReads();
		await chips.getByText('Stock').click();
		await expect(rows).toHaveCount(1);
		await expect(rows).toContainText('Stock is expiring');
		// back to All from the keyboard: the chips are one tab stop, arrows move between them
		await page.keyboard.press('ArrowLeft');
		await page.keyboard.press('ArrowLeft');
		await page.keyboard.press('Space');
		await expect(rows).toHaveCount(2);
		expect(await listReads()).toBe(reads);
	});
});

// the overlay is its own surface: it fits the viewport below the floor too, where the page behind may scroll
for (const screen of [...FIT_SCREENS, ...SHORT_SCREENS]) {
	test(`${screen.name}: the open inbox fits the viewport and the page behind keeps its height`, async ({
		page
	}) => {
		await page.setViewportSize({ width: screen.width, height: screen.height });
		const many = Array.from({ length: 14 }, (_, i) =>
			notice(i + 1, {
				title: `Notice number ${i + 1} with a title long enough to need its room`,
				// two kinds, so the filter chips take their row too
				category: i % 2 ? 'stock_expiring' : 'lead_assigned',
				created_at: ago(i * 5)
			})
		);
		// the older page the list's sentinel may read once "Show older" scrolls into view: its own notices and a further
		// page, so the button stays (the first page again would echo cursor c2, which ends the list and drops the button)
		const older = Array.from({ length: 14 }, (_, i) => notice(i + 15, { created_at: ago(72 + i) }));
		await signedIn(page, [
			unreadCount(14),
			inboxPage(many, { nextCursor: 'c2' }),
			inboxPage(older, { cursor: 'c2', nextCursor: 'c3' })
		]);
		await page.waitForLoadState('networkidle');
		// the Home behind is measured at its final height: its cards' own reads have landed (a skeleton is another
		// height) and they have risen into place (a card still moving adds to the scroll height)
		await expect(page.locator('[data-widget] [data-slot="skeleton"]')).toHaveCount(0);
		await animationsEnded(page);
		const before = await screenOverflow(page);
		await bell(page).click();
		await expect(inbox(page).getByRole('listitem').first()).toBeVisible();
		await page.waitForLoadState('networkidle');
		// the overlay's own box is measured where it rests: its slide-in has ended (a loaded runner is slower than a pause)
		await animationsEnded(page);
		// the overlay floats: the page behind it is exactly as tall as it was (and never scrolls sideways)
		expect(await screenOverflow(page)).toEqual(before);
		expect(before.inline).toBeLessThanOrEqual(0);
		const box = (await inbox(page).boundingBox())!;
		expect(box.x).toBeGreaterThanOrEqual(0);
		expect(box.y).toBeGreaterThanOrEqual(0);
		expect(box.x + box.width).toBeLessThanOrEqual(screen.width);
		expect(box.y + box.height).toBeLessThanOrEqual(screen.height);
		// the long list scrolls inside the overlay, and its last control is reachable there
		await inbox(page).getByRole('button', { name: 'Show older' }).scrollIntoViewIfNeeded();
		await expect(inbox(page).getByRole('button', { name: 'Show older' })).toBeVisible();
	});
}

test.describe('on a phone', () => {
	test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

	test('the bell in the phone top bar opens it, within the screen; More holds no second entry', async ({
		page
	}) => {
		await signedIn(page, [unreadCount(1), inboxPage([notice(1, { title: 'From the bell' })])]);
		await page
			.locator('[data-shell="topbar"]')
			.getByRole('button', { name: /^Notifications/ })
			.tap();
		await expect(inbox(page).getByText('From the bell')).toBeVisible();
		const box = (await inbox(page).boundingBox())!;
		expect(box.x).toBeGreaterThanOrEqual(0);
		expect(box.x + box.width).toBeLessThanOrEqual(390);
		expect(box.y + box.height).toBeLessThanOrEqual(844);
		await page.keyboard.press('Escape');
		await tabBarMore(page).tap();
		await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
		await expect(
			page.locator('[data-shell="tabbar"], [role="dialog"]').getByText('Notifications')
		).toHaveCount(0);
	});
});
