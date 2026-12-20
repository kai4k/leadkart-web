/**
 * The apps the Super Admin's dock lists, in dock order, with the h1 each opens on: what apps.live.spec.ts walks.
 * `src/lib/config/nav.ts` `APPS` is the source of truth; tests/unit/live/dock.test.ts keeps this list equal to it
 * (the Super Admin holds everything, so the whole catalogue is in the dock), so a new app fails a unit test, not a run.
 */
export type AppUnderTest = {
	key: string;
	label: string;
	href: string;
	/** What the page's h1 reads for the Super Admin. */
	h1: string | RegExp;
	/** Go answers this app's page makes that are known and expected to fail today. */
	gaps?: readonly string[];
	/** The finding (task-live-report.md) that records those gaps. */
	finding?: string;
};

export const APPS: readonly AppUnderTest[] = [
	// Home's h1 is the greeting ("Hello, Asha" until the clock is read, then "Good morning, Asha")
	{
		key: 'home',
		label: 'Home',
		href: '/home',
		h1: /^(Hello|Good (morning|afternoon|evening)), /
	},
	{ key: 'leads', label: 'Leads', href: '/leads', h1: 'Leads' },
	{ key: 'orders', label: 'Orders', href: '/orders', h1: 'Orders' },
	{ key: 'payments', label: 'Payments', href: '/payments', h1: 'Payments' },
	{ key: 'marketplace', label: 'Marketplace', href: '/marketplace', h1: 'Browse' },
	{ key: 'stock', label: 'Stock', href: '/inventory', h1: 'Stock' },
	{ key: 'dispatch', label: 'Dispatch', href: '/dispatch', h1: 'Dispatch' },
	{ key: 'purchase', label: 'Purchase', href: '/purchase', h1: 'Purchase' },
	{ key: 'tasks', label: 'Tasks', href: '/tasks', h1: 'Tasks' },
	{ key: 'reports', label: 'Reports', href: '/reports/targets', h1: 'Reports' },
	{ key: 'team', label: 'Team', href: '/settings/users', h1: 'Team' },
	{ key: 'companies', label: 'Companies', href: '/operator/tenants', h1: 'Companies' },
	{ key: 'supply', label: 'Supply', href: '/supply', h1: 'Queue' },
	{ key: 'people', label: 'People', href: '/operator/persons', h1: 'People' },
	{ key: 'settings', label: 'Settings', href: '/settings/tenant', h1: 'Platform' }
];
