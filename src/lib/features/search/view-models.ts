/**
 * The palette's Pages, as it lists them: the nav entries the caller may open. Several apps name a view alike ("Import
 * inbox" in Purchase, Stock and Payments; "Orders" and "Payments" in their own app and in Purchase), so an entry whose
 * label another entry shares also says its app, and no two lines read the same. A label one entry has stays plain.
 */
import { appForPath, type VisibleNavSection } from '#lib/config/nav.ts';
import type { LucideIcon } from '#lib/icons/index.ts';
import { RECORD_OPENERS, type Can } from './record-openers';
import type { RecordSearchResponse } from './schemas';

type NavItem = VisibleNavSection['items'][number];
export type PageEntry = NavItem & { app?: string };

export function pageEntries(items: readonly NavItem[]): PageEntry[] {
	const uses = new Map<string, number>();
	for (const i of items) uses.set(i.label, (uses.get(i.label) ?? 0) + 1);
	return items.map((i) => {
		const app = (uses.get(i.label) ?? 0) > 1 ? appForPath(i.href)?.label : undefined;
		return app ? { ...i, app } : i;
	});
}

export type RecordGroup = {
	kind: string;
	heading: string;
	icon: LucideIcon;
	hits: { id: string; title: string; subtitle: string; href: string }[];
};

/** The answer as the palette lists it. A kind this build cannot open is left out. */
export function recordGroups(
	answer: RecordSearchResponse,
	byPhone: boolean,
	can: Can
): RecordGroup[] {
	return answer.groups.flatMap((group) => {
		const opener = RECORD_OPENERS[group.kind];
		if (!opener || group.hits.length === 0) return [];
		return {
			kind: group.kind,
			heading: (byPhone && opener.phoneHeading) || opener.heading,
			icon: opener.icon,
			hits: group.hits.map((hit) => ({
				id: hit.id,
				title: hit.title,
				subtitle: hit.subtitle,
				href: opener.href(hit, can)
			}))
		};
	});
}
