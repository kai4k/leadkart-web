/**
 * The app catalogue as the dock draws it for a viewer who may open everything (`APPS` in `src/lib/config/nav.ts`,
 * catalogue order), and the phone tab bar's split of it (the four highest `phonePriority`, then More in priority
 * order). The ONE list the shell specs read; a unit test keeps it equal to the catalogue, so an app added there
 * fails here until it is listed (the dock specs counted 8 apps after Dispatch made 9).
 */
export const DOCK_APP_KEYS = [
	'home',
	'leads',
	'orders',
	'payments',
	'marketplace',
	'stock',
	'dispatch',
	'purchase',
	'tasks',
	'reports',
	'team',
	'companies',
	'supply',
	'people',
	'settings'
] as const;

/** The tab bar's four tabs, by phone priority. */
export const TAB_BAR_KEYS = ['home', 'leads', 'orders', 'companies'] as const;

/** The other apps' labels in the More sheet, by phone priority. */
export const MORE_SHEET_APPS = [
	'Payments',
	'Marketplace',
	'Stock',
	'Dispatch',
	'Team',
	'Purchase',
	'Reports',
	'Tasks',
	'Settings',
	'Supply',
	'People'
] as const;
