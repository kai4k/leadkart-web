/**
 * The inbox gateway speaks Go's names: `GET /notifications` (keyset), `GET /notifications/unread-count`,
 * `POST /notifications/read-all` ({ marked_read }), `POST /notifications/{id}/read` and `/dismiss` (204).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	dismissNotification,
	getUnreadCount,
	listNotifications,
	markAllNotificationsRead,
	markNotificationRead
} from '#lib/features/notifications/api.ts';
import { fakeNotification } from '../../../support/fake/vitest.ts';

afterEach(() => vi.unstubAllGlobals());

const ID = '3f1c2b4a-5d6e-4f70-8a91-b2c3d4e5f607';
const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const url = (f: ReturnType<typeof vi.fn>, i = 0) =>
	new URL(String(f.mock.calls[i]![0]), 'http://x');
const init = (f: ReturnType<typeof vi.fn>, i = 0) => f.mock.calls[i]![1] as RequestInit;

describe('reads', () => {
	it('a page of the inbox: the cursor goes out, the next one comes back', async () => {
		const f = vi.fn().mockResolvedValue(
			json({
				items: [fakeNotification({ id: ID }), fakeNotification()],
				has_more: true,
				next_cursor: 'c2'
			})
		);
		vi.stubGlobal('fetch', f);
		const page = await listNotifications({ cursor: 'c1' });
		expect(url(f).pathname).toBe('/api/v1/notifications');
		expect(Object.fromEntries(url(f).searchParams)).toEqual({ cursor: 'c1' });
		expect(page.items[0]!.id).toBe(ID);
		expect(page).toMatchObject({ has_more: true, next_cursor: 'c2' });
	});

	it('a category added in Go after this build is a notice, not a failed inbox', async () => {
		const f = vi
			.fn()
			.mockResolvedValue(
				json({ items: [{ ...fakeNotification(), category: 'invoice_overdue' }], has_more: false })
			);
		vi.stubGlobal('fetch', f);
		const page = await listNotifications();
		expect(page.items[0]!.category).toBe('invoice_overdue');
		expect(page.has_more).toBe(false);
	});

	it('the badge is one read of the count', async () => {
		const f = vi.fn().mockResolvedValue(json({ unread_count: 7 }));
		vi.stubGlobal('fetch', f);
		expect(await getUnreadCount()).toEqual({ unread_count: 7 });
		expect(url(f).pathname).toBe('/api/v1/notifications/unread-count');
		expect(f).toHaveBeenCalledTimes(1);
	});
});

describe('writes', () => {
	it('mark read and dismiss are POSTs on the notice, answered 204', async () => {
		const f = vi
			.fn()
			.mockImplementation(() => Promise.resolve(new Response(null, { status: 204 })));
		vi.stubGlobal('fetch', f);
		await markNotificationRead(ID);
		await dismissNotification(ID);
		expect(url(f, 0).pathname).toBe(`/api/v1/notifications/${ID}/read`);
		expect(init(f, 0).method).toBe('POST');
		expect(url(f, 1).pathname).toBe(`/api/v1/notifications/${ID}/dismiss`);
		expect(init(f, 1).method).toBe('POST');
	});

	it('an id is one path segment, never a path', async () => {
		const f = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
		vi.stubGlobal('fetch', f);
		expect(() => markNotificationRead('..')).toThrow(TypeError);
		await markNotificationRead('a/b');
		expect(url(f).pathname).toBe('/api/v1/notifications/a%2Fb/read');
	});

	it('mark all read answers how many it flipped', async () => {
		const f = vi.fn().mockResolvedValue(json({ marked_read: 4 }));
		vi.stubGlobal('fetch', f);
		expect(await markAllNotificationsRead()).toBe(4);
		expect(url(f).pathname).toBe('/api/v1/notifications/read-all');
		expect(init(f).method).toBe('POST');
	});
});
