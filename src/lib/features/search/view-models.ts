/**
 * The palette's Pages, as it lists them: the nav entries the caller may open. Several apps name a view alike ("Import
 * inbox" in Purchase, Stock and Payments; "Orders" and "Payments" in their own app and in Purchase), so an entry whose
 * label another entry shares also says its app, and no two lines read the same. A label one entry has stays plain.
 */
import { appForPath, type VisibleNavSection } from '#lib/config/nav.ts';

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
