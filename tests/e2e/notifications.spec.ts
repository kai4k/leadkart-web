import type { Page } from '@playwright/test';
import { expect, test } from './helpers/test';
import { listMockCalls, registerMock, registerMocks, registerOutOfContract } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { FIT_SCREENS } from './helpers/screens';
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

async function signedIn(page: Page, mocks: Parameters<typeof registerMocks>[0] = []) {
	await signInAsTier(page, { tier: 'tenant-admin', permissions: ['tenant.admin'] });
	// the sign-in's own landing has read the count (0): that read must not use up a fixture meant for the next load
	await page.waitForLoadState('networkidle');
	await registerMocks(mocks);
	await page.goto('/home');
	await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
}

test.describe('the bell', () => {
	test('shows how many are unread, names them for assistive tech and says it politely', async ({
		page
	}) => {
		await signedIn(page, [unreadCount(3), inboxPage([notice(1)])]);
		await expect(bell(page)).toHaveAccessibleName('Notifications, 3 new');
		await expect(bell(page).locator('[data-slot="badge"]')).toHaveText('3');
		// the count is also in a polite live region (the badge itself is hidden from assistive tech)
		await expect(page.getByRole('status').filter({ hasText: 'Notifications, 3 new' })).toHaveCount(
			1
		);
	});

	test('has no badge with nothing unread, and reads the count once, not on a timer', async ({
		page
	}) => {
		await signedIn(page, [unreadCount(0)]);
		await expect(bell(page)).toHaveAccessibleName('Notifications');
		await expect(bell(page).locator('[data-slot="badge"]')).toHaveCount(0);
		const reads = (await listMockCalls()).filter((c) => c.path.endsWith('/unread-count'));
		await page.waitForTimeout(1_500);
		expect((await listMockCalls()).filter((c) => c.path.endsWith('/unread-count'))).toHaveLength(
			reads.length
		);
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
					source_entity_id: LEAD_ID
				}),
				notice(2, { category: 'order_confirmed', title: 'Order confirmed', created_at: ago(0.01) }),
				notice(3, {
					category: 'stock_expiring',
					title: 'Expiry alert: PCM-500',
					state: 'read',
					created_at: ago(24)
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
					source_entity_id: LEAD_ID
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
					{ ...notice(1, { title: 'An invoice is overdue' }), category: 'invoice_overdue' },
					notice(2, { title: 'A known one', category: 'order_delivered' })
				],
				has_more: false
			}
		});
		await bell(page).click();
		const rows = inbox(page).getByRole('listitem');
		await expect(rows).toHaveCount(2);
		await expect(rows.nth(0)).toContainText('An invoice is overdue');
		await expect(rows.nth(0).getByRole('link')).toHaveCount(0);
		await expect(rows.nth(1).getByRole('link')).toHaveCount(1);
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
});

for (const screen of FIT_SCREENS) {
	test(`${screen.name}: the open inbox fits the viewport and the page does not scroll`, async ({
		page
	}) => {
		await page.setViewportSize({ width: screen.width, height: screen.height });
		const many = Array.from({ length: 14 }, (_, i) =>
			notice(i + 1, {
				title: `Notice number ${i + 1} with a title long enough to need its room`,
				created_at: ago(i * 5)
			})
		);
		await signedIn(page, [unreadCount(14), inboxPage(many, { nextCursor: 'c2' })]);
		await page.waitForLoadState('networkidle');
		const before = await screenOverflow(page);
		await bell(page).click();
		await expect(inbox(page).getByRole('listitem').first()).toBeVisible();
		await page.waitForLoadState('networkidle');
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

	test('the More sheet has the inbox, with its count, and opens the same overlay', async ({
		page
	}) => {
		await signedIn(page, [unreadCount(4), inboxPage([notice(1, { title: 'A phone notice' })])]);
		await page.locator('[data-shell="tabbar"]').getByRole('button', { name: 'More' }).click();
		const entry = page.locator('[data-more-inbox]');
		await expect(entry).toHaveAccessibleName('Notifications, 4 new');
		await entry.click();
		await expect(inbox(page)).toBeVisible();
		await expect(inbox(page).getByText('A phone notice')).toBeVisible();
		const box = (await inbox(page).boundingBox())!;
		expect(box.x).toBeGreaterThanOrEqual(0);
		expect(box.x + box.width).toBeLessThanOrEqual(390);
		expect(box.y + box.height).toBeLessThanOrEqual(844);
	});

	test('the bell in the phone top bar opens it too', async ({ page }) => {
		await signedIn(page, [unreadCount(1), inboxPage([notice(1, { title: 'From the bell' })])]);
		await page
			.locator('[data-shell="topbar"]')
			.getByRole('button', { name: /^Notifications/ })
			.tap();
		await expect(inbox(page).getByText('From the bell')).toBeVisible();
	});
});
