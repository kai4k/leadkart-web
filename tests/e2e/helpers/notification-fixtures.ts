/**
 * The inbox as Go answers it, for the specs that open the bell (`notifications.spec.ts`, the a11y scan): a notice of
 * a given category, one keyset page of them, the unread count. Every body is a Go-shaped answer (the mock checks it
 * against the generated contract).
 */
import { FAKE_NOW, fakeNotification } from '../../support/fake/playwright';
import type { MockFixture } from './mock';

export const NOTIFICATIONS = '/api/v1/notifications';
/** A lead's id, as a notice names its source record. */
export const LEAD_ID = '3f1c2b4a-5d6e-4f70-8a91-b2c3d4e5f607';

const U = (n: number) => `00000000-0000-4000-8000-0000000007${String(n).padStart(2, '0')}`;

/** `hoursAgo` hours before now: the browser's clock is pinned at FAKE_NOW, and the app groups by its business day. */
export const ago = (hoursAgo: number): string =>
	new Date(FAKE_NOW - hoursAgo * 3_600_000).toISOString();

/** Go's 204 for marking one notice read / dismissing it. */
export const answersRead = (n: number): MockFixture => ({
	method: 'POST',
	path: `${NOTIFICATIONS}/${U(n)}/read`,
	status: 204
});
export const answersDismiss = (n: number): MockFixture => ({
	method: 'POST',
	path: `${NOTIFICATIONS}/${U(n)}/dismiss`,
	status: 204
});

/** Notice `n` (its id is stable): unread unless the test says otherwise. */
export function notice(n: number, over: Parameters<typeof fakeNotification>[0] = {}) {
	return fakeNotification({ id: U(n), state: 'unread', created_at: ago(0), ...over });
}

/** One page of the inbox. `cursor` makes it the page that follows that cursor; `times` limits it to its first hits. */
export function inboxPage(
	items: ReturnType<typeof notice>[],
	opts: { nextCursor?: string; cursor?: string; times?: number } = {}
): MockFixture {
	return {
		method: 'GET',
		path: NOTIFICATIONS,
		query: opts.cursor ? { cursor: opts.cursor } : undefined,
		status: 200,
		body: {
			items,
			has_more: opts.nextCursor !== undefined,
			...(opts.nextCursor ? { next_cursor: opts.nextCursor } : {})
		},
		times: opts.times
	};
}

/** The badge's read. */
export function unreadCount(n: number, times?: number): MockFixture {
	return {
		method: 'GET',
		path: `${NOTIFICATIONS}/unread-count`,
		status: 200,
		body: { unread_count: n },
		times
	};
}

/** While a password change is pending Go refuses every notification route (403 `password_change_required`). */
export function passwordChangePendingInboxMocks(): MockFixture[] {
	return [
		{
			method: 'GET',
			path: `${NOTIFICATIONS}/unread-count`,
			status: 403,
			body: { error: 'password_change_required' }
		}
	];
}
