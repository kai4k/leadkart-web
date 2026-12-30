/**
 * Pure view-models for the inbox: Go's notices as render-ready rows, grouped by the company's business day
 * (India's, `business-time.ts`: a notice from 11:40 pm and one from 12:10 am are different days wherever the
 * browser's clock is). No async, no side effects.
 */
import type { LucideIcon } from '#lib/icons/index.ts';
import { businessDay, BUSINESS_ZONE } from '#lib/utils/business-time.ts';
import { BUSINESS_LOCALE } from '#lib/utils/format.ts';
import {
	categoryEntry,
	targetExport,
	type NoticeGroup,
	type NoticePane
} from './notification-categories.ts';
import type { NotificationDto } from './schemas.ts';

export interface InboxRow {
	id: string;
	icon: LucideIcon;
	categoryKey: string;
	/** The kind the inbox filters it under; null for a category this build does not know. */
	group: NoticeGroup | null;
	title: string;
	body: string | null;
	/** "2:30 pm", in the business zone. */
	time: string;
	unread: boolean;
	/** Where it opens; null when it opens nothing. */
	href: string | null;
	/** The record `href`'s app opens as page state (a member in Team), never in the URL; null when none. */
	pane: NoticePane | null;
	/** The file it downloads when chosen (an export notice), else null. */
	exportId: string | null;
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
		group: entry.group,
		title: n.title,
		body: n.body?.trim() ? n.body : null,
		time: timeFmt.format(new Date(n.created_at)),
		unread: n.state === 'unread',
		href: entry.href(n),
		pane: entry.pane(n),
		exportId: targetExport(n)
	};
}

// the cache projections of the inbox's writes live in `inbox-cache.ts` (the bell's count query reads them, and this module
// reaches the categories and the business clock, which the shell need not load)
export { withAllRead, withNoticeState } from './inbox-cache.ts';

/**
 * The inbox in the order Go sent it (newest first; Go leaves the dismissed ones out), consecutive notices of one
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
