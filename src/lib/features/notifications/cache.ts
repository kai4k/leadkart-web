/**
 * How the inbox's writes change the pages already loaded (`queries.ts` projects them instead of re-reading). Its own
 * module: the queries module is in the shell (the bell's unread count), and `view-models.ts` reaches the categories
 * and the business clock, which the shell need not load.
 */
import type { NotificationDto } from './schemas.ts';

/** The loaded pages of the inbox, as the infinite query holds them. */
export interface InboxPages {
	pages: Array<{ items: NotificationDto[] }>;
}

function mapNotices<D extends InboxPages>(data: D, f: (n: NotificationDto) => NotificationDto): D {
	return { ...data, pages: data.pages.map((p) => ({ ...p, items: p.items.map(f) })) };
}

/**
 * What Go's answer to a write means for the pages already loaded: 204 says the transition happened, so the
 * cache is projected instead of re-read. Reading is only ever unread -> read. Go's list leaves dismissed notices
 * out, so a dismissal takes the notice out of the pages, as the next read would.
 */
export function withNoticeState<D extends InboxPages>(
	data: D,
	id: string,
	state: 'read' | 'dismissed'
): D {
	if (state === 'dismissed')
		return {
			...data,
			pages: data.pages.map((p) => ({ ...p, items: p.items.filter((n) => n.id !== id) }))
		};
	return mapNotices(data, (n) => (n.id === id && n.state === 'unread' ? { ...n, state } : n));
}

/** Mark all read: every unread notice of the loaded pages is read. */
export function withAllRead<D extends InboxPages>(data: D): D {
	return mapNotices(data, (n) => (n.state === 'unread' ? { ...n, state: 'read' } : n));
}
