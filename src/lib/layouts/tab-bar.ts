import type { App } from '#lib/config/nav.ts';

/** How many apps the phone tab bar names; the rest wait behind More. */
export const PHONE_TABS = 4;

export interface TabLayout {
	/** The apps with a tab of their own, most used first (`phonePriority`). */
	tabs: App[];
	/** Left of New and right of New (New sits in the middle of the tabs). */
	before: App[];
	after: App[];
	/** The apps behind More; empty up to four apps, so a small viewer never sees an empty More. */
	more: App[];
}

/** Top four apps by `phonePriority` (catalogue order breaks ties), split around the centre New. */
export function tabLayout(apps: readonly App[]): TabLayout {
	const ranked = apps
		.map((app, order) => ({ app, order }))
		.sort((a, b) => b.app.phonePriority - a.app.phonePriority || a.order - b.order)
		.map((r) => r.app);
	const tabs = ranked.slice(0, PHONE_TABS);
	const half = Math.ceil(tabs.length / 2);
	return {
		tabs,
		before: tabs.slice(0, half),
		after: tabs.slice(half),
		more: ranked.slice(PHONE_TABS)
	};
}
