/**
 * Root key prefix of each resource's queries. Every feature's key factory builds on its root
 * (`[...queryRoots.users, 'list']`), and anything that must invalidate ANOTHER feature's
 * cache (a role delete changes the users views) uses the same root, never a literal.
 *
 * Only the roots in use are listed: a feature joins when its key factory is migrated.
 */
export const queryRoots = {
	users: ['users'],
	roles: ['roles'],
	tenants: ['tenants'],
	companySettings: ['company-settings'],
	/** Workday rules, holidays and attendance. */
	people: ['people'],
	crmLeads: ['crm-leads'],
	orders: ['orders'],
	/** every report read */
	reports: ['report'],
	/** Receivables (what customers owe) and the cheque register: a clearance writes payments on orders. */
	payments: ['payments'],
	tasks: ['tasks'],
	dispatch: ['dispatch'],
	/** A company's marketplace: the storefront, its purchases and its lead account. A buy changes all three. */
	marketplace: ['marketplace'],
	supply: ['supply'],
	/** The supplier side: every list and detail of every Purchase document, one root so a write can name a slice of it. */
	purchase: ['purchase'],
	/** Products, batches and the stock ledger: a batch movement changes the product's totals and every list of it. */
	inventory: ['inventory'],
	/** Write-off and adjustment requests waiting on a second person (the Approvals app's Stock changes). */
	stockChanges: ['stock-changes'],
	stockCounts: ['stock-counts'],
	permissionRequests: ['permission-requests'],
	/** The operator's open impersonation sessions (the banner's reason and expiry of the held one). */
	impersonation: ['impersonation'],
	/** Requests to change a member's sign-in email: the caller's own, a company's queue, LeadKart staff's queue. */
	emailChangeRequests: ['email-change-requests'],
	/** The sales-target boards, by range of months, and the version history of a member-month. */
	activityTargets: ['activity-targets'] as const,
	/** Scorecards, leaderboard and growth reads. */
	performance: ['performance'],
	targets: ['targets'],
	/** Orders' discount and write-off approval requests (the Approvals app's Discounts and Write-offs sections). */
	approvals: ['approvals'],
	mySessions: ['me', 'sessions'],
	home: ['home'],
	/** The caller's inbox: the unread badge and the notice list. */
	notifications: ['notifications'],
	/** The company's import log (each file imported, by kind). */
	imports: ['imports'],
	/** What the company's data misses ("Complete your data"): a write that fills a field re-reads it. */
	completeness: ['completeness'],
	/** A printable record's share links. */
	documents: ['documents'],
	/** Saved list views, by list key. */
	savedViews: ['saved-views']
} as const;

/**
 * The slices of another feature's cache that a write outside it changes (a dispatch moves its order and the stock),
 * so it re-reads exactly them and not every query under the root. The owning feature builds its own keys from these,
 * so the shape lives once.
 */
export const sharedKeys = {
	/** every member list (Active, Inactive, All, filtered): a bulk import adds members */
	memberLists: () => [...queryRoots.users, 'list'] as const,
	/** every names read (attribution) */
	memberNames: () => [...queryRoots.users, 'names'] as const,
	/** every member picker search */
	memberSearches: () => [...queryRoots.users, 'membership-search'] as const,
	/** every order list (not the quotations) */
	orderLists: () => [...queryRoots.orders, 'order-list'] as const,
	/** every cached order detail */
	orders: () => [...queryRoots.orders, 'order'] as const,
	/** one order's detail */
	order: (id: string) => [...queryRoots.orders, 'order', id] as const,
	/** every product list */
	productLists: () => [...queryRoots.inventory, 'list'] as const,
	/** everything cached under any product: detail, batches, FEFO, ledger */
	products: () => [...queryRoots.inventory, 'product'] as const,
	/** every batch's own ledger */
	batchLedgers: () => [...queryRoots.inventory, 'batch-ledger'] as const,
	/** Purchase's summary (Home's Purchase card reads it): under Purchase's derived views, so every purchase write re-reads it */
	purchaseSummary: () => [...queryRoots.purchase, 'derived', 'summary'] as const,
	/** The rep Home's "reminders that remind me": under the Leads reminders, so every reminder write re-reads it */
	myReminders: (pageSize: number) =>
		[...queryRoots.crmLeads, 'reminders', 'mine', pageSize] as const
};
