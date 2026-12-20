/** Go's activity modules (`module` of the company feed), each with the key of its label. */
export const AUDIT_MODULE_LABELS = {
	companysettings: 'audit.modules.companysettings',
	crm: 'audit.modules.crm',
	dispatch: 'audit.modules.dispatch',
	documents: 'audit.modules.documents',
	identity: 'audit.modules.identity',
	imports: 'audit.modules.imports',
	inventory: 'audit.modules.inventory',
	notifications: 'audit.modules.notifications',
	orders: 'audit.modules.orders',
	platform: 'audit.modules.platform',
	purchase: 'audit.modules.purchase',
	tasks: 'audit.modules.tasks'
} as const;

export type AuditModule = keyof typeof AUDIT_MODULE_LABELS;

export const AUDIT_MODULES = Object.keys(AUDIT_MODULE_LABELS) as AuditModule[];

/** What a feed read asks of Go. */
export type ActivityParams = {
	cursor?: string | null;
	/** Go's `page_size`. */
	pageSize?: number;
	/** The company feed only: a membership id ("everything X did"; a member who left still has a trail). */
	actor?: string;
	/** The company feed only: events of these modules (`AUDIT_MODULES`). */
	module?: AuditModule[];
	/** The company feed only: events on these records (ids, 20 at most). */
	record_id?: string[];
	/** The company feed only: events at or after this time (RFC 3339). */
	from?: string;
	/** The company feed only: events before this time (RFC 3339, exclusive). */
	to?: string;
};
