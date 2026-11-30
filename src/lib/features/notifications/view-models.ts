/**
 * Pure view-models for the inbox: Go's notices as render-ready rows, grouped by the company's business day
 * (India's, `business-time.ts`: a notice from 11:40 pm and one from 12:10 am are different days wherever the
 * browser's clock is). No async, no side effects.
 */
import type { LucideIcon } from '#lib/icons/index.ts';
import { businessDay, BUSINESS_ZONE } from '#lib/utils/business-time.ts';
import { BUSINESS_LOCALE } from '#lib/utils/format.ts';
import { categoryEntry } from './categories.ts';
import type { NotificationDto } from './schemas.ts';

export interface InboxRow {
	id: string;
	icon: LucideIcon;
	categoryKey: string;
	title: string;
	body: string | null;
	/** "2:30 pm", in the business zone. */
	time: string;
	unread: boolean;
	/** Where it opens; null when it opens nothing. */
	href: string | null;
}

export interface InboxGroup {
	/** The business day, `YYYY-MM-DD`. */
	day: string;
	/** `today` / `yesterday` get a word; any other day is shown as a date. */
	relative: 'today' | 'yesterday' | null;
	rows: InboxRow[];
}

const timeFmt = new Intl.DateTimeFormat(BUSINESS_LOCALE, {
	hour: 'numeric',
	minute: '2-digit',
	timeZone: BUSINESS_ZONE
});

const DAY_MS = 86_400_000;

function toRow(n: NotificationDto): InboxRow {
	const entry = categoryEntry(n.category);
	return {
		id: n.id,
		icon: entry.icon,
		categoryKey: entry.labelKey,
		title: n.title,
		body: n.body?.trim() ? n.body : null,
		time: timeFmt.format(new Date(n.created_at)),
		unread: n.state === 'unread',
		href: entry.href(n)
	};
}

/** A page shows a row unless every notice on it was dismissed (Go keeps dismissed ones in the list). */
export const showsARow = (page: { items: readonly NotificationDto[] }): boolean =>
	page.items.some((n) => n.state !== 'dismissed');

/** The loaded pages of the inbox, as the infinite query holds them. */
export interface InboxPages {
	pages: Array<{ items: NotificationDto[] }>;
}

function mapNotices<D extends InboxPages>(data: D, f: (n: NotificationDto) => NotificationDto): D {
	return { ...data, pages: data.pages.map((p) => ({ ...p, items: p.items.map(f) })) };
}

/**
 * What Go's answer to a write means for the pages already loaded: 204 says the transition happened, so the
 * cache is projected instead of re-read. Reading is only ever unread -> read; dismissing takes any state.
 */
export function withNoticeState<D extends InboxPages>(
	data: D,
	id: string,
	state: 'read' | 'dismissed'
): D {
	return mapNotices(data, (n) =>
		n.id === id && (state === 'dismissed' || n.state === 'unread') ? { ...n, state } : n
	);
}

/** Mark all read: every unread notice of the loaded pages is read. */
export function withAllRead<D extends InboxPages>(data: D): D {
	return mapNotices(data, (n) => (n.state === 'unread' ? { ...n, state: 'read' } : n));
}

/**
 * The inbox in the order Go sent it (newest first), dismissed notices left out, consecutive notices of one
 * business day under one heading.
 */
export function groupByDay(
	items: readonly NotificationDto[],
	now: Date = new Date()
): InboxGroup[] {
	const today = businessDay(now);
	const yesterday = businessDay(new Date(now.getTime() - DAY_MS));
	const groups: InboxGroup[] = [];
	for (const n of items) {
		if (n.state === 'dismissed') continue;
		const day = businessDay(new Date(n.created_at));
		let group = groups.at(-1);
		if (group?.day !== day) {
			group = {
				day,
				relative: day === today ? 'today' : day === yesterday ? 'yesterday' : null,
				rows: []
			};
			groups.push(group);
		}
		group.rows.push(toRow(n));
	}
	return groups;
}
