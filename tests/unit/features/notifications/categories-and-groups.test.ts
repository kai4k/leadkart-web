/**
 * The category table (one entry per Go category, unknown ones generic and linkless), the target table (a notice opens
 * the page its structured target names, built only from a record id) and the day grouping (the company's business day,
 * newest first).
 */
import { describe, expect, it, vi } from 'vitest';

// `resolve` fills the route's params the way Kit does (the stub keeps the template)
vi.mock('$app/paths', async () => ({
	resolve: (await import('../../helpers/kit-resolve.ts')).fillRoute
}));

import {
	CATEGORIES,
	categoryEntry,
	targetExport
} from '#lib/features/notifications/notification-categories.ts';
import { notificationSchema, type NotificationDto } from '#lib/features/notifications/schemas.ts';
import {
	groupByDay,
	withAllRead,
	withNoticeState
} from '#lib/features/notifications/view-models.ts';
import { NotificationDto as GeneratedNotification } from '../../../../src/lib/api/generated/openapi-zod.ts';
import { fakeNotification } from '../../../support/fake/vitest.ts';

const ID = '3f1c2b4a-5d6e-4f70-8a91-b2c3d4e5f607';
const notice = (over: Parameters<typeof fakeNotification>[0] = {}): NotificationDto =>
	fakeNotification(over);

type Kind = NonNullable<NotificationDto['target']>['kind'];
/** The page a notice of this category opens when Go's target is `kind` (and `id`). */
const open = (category: string, kind: Kind, id?: string, over: Record<string, unknown> = {}) =>
	categoryEntry(category).href({
		...notice(),
		category,
		target: id === undefined ? { kind } : { kind, id },
		...over
	});

describe('the category table', () => {
	it('has an entry for every category Go sends (a new one fails here and in the compiler)', () => {
		for (const category of GeneratedNotification.shape.category.options) {
			const entry = categoryEntry(category);
			expect(entry, category).toBe(CATEGORIES[category]);
			expect(entry.labelKey).toBe(`notifications.category.${category}`);
		}
		expect(Object.keys(CATEGORIES).sort()).toEqual(
			[...GeneratedNotification.shape.category.options].sort()
		);
	});

	it('maps every target kind Go sends to a page or to none: a new kind fails here', () => {
		const kinds = GeneratedNotification.shape.target.unwrap().shape.kind.options;
		for (const kind of kinds) expect(() => open('lead_assigned', kind, ID), kind).not.toThrow();
	});

	it('opens the receipt, the licences, and the import page of the kind that finished', () => {
		expect(open('payment_received', 'receipt', ID)).toBe(`/payments/receipts/${ID}`);
		expect(open('payment_received', 'receipt', '../x')).toBe('/payments/receipts');
		expect(open('licence_expiry', 'company_licences')).toBe('/settings/tenant/licences');
		expect(open('new_lead', 'marketplace_lead', ID)).toBe(`/marketplace/browse/${ID}`);
		const imported = (kind: string) =>
			open('import_done', 'import', ID, { source_entity_type: `import_done_${kind}` });
		expect(
			Object.fromEntries(
				[
					'suppliers',
					'products',
					'batches',
					'users',
					'customers',
					'leads',
					'lead_follow_ups',
					'customer_accounts',
					'opening_receivables',
					'opening_payables',
					'hologram'
				].map((kind) => [kind, imported(kind)])
			)
		).toEqual({
			suppliers: '/purchase/import/suppliers',
			products: '/inventory/import/medicines',
			batches: '/inventory/import/batches',
			users: '/settings/users/import',
			customers: '/payments/import/customers',
			leads: '/leads/import',
			lead_follow_ups: '/leads/import',
			customer_accounts: '/payments/import/open-bills',
			opening_receivables: '/payments/import/open-bills',
			opening_payables: '/payments/import/open-bills',
			hologram: null
		});
	});

	it('opens a lead, an order, or the stock view that lists the notice', () => {
		expect(open('lead_assigned', 'lead', ID)).toBe(`/leads/${ID}`);
		expect(open('lead_converted', 'lead', ID)).toBe(`/leads/${ID}`);
		expect(open('order_confirmed', 'order', ID)).toBe(`/orders/orders/${ID}`);
		expect(open('order_delivered', 'order', ID)).toBe(`/orders/orders/${ID}`);
		// a batch is listed by the expiring view; a product opens in the low-stock view, with the product open
		expect(open('stock_expiring', 'batch', ID)).toBe('/inventory/expiring');
		expect(open('stock_below_reorder', 'product', ID)).toBe(`/inventory/low/${ID}`);
		// a batch already expired on hand is not in the expiring view (sellable batches only): it opens the catalogue
		expect(open('stock_expiring', 'batch', ID, { source_entity_type: 'batch_expired' })).toBe(
			'/inventory/medicines'
		);
	});

	it('opens the invoice, the bounced cheque, the purchase order or the bill a backlog notice is about', () => {
		expect(open('invoice_due_soon', 'invoice', ID)).toBe(`/payments/due/${ID}`);
		expect(open('invoice_overdue', 'invoice', ID)).toBe(`/payments/due/${ID}`);
		expect(open('cheque_bounced', 'cheque', ID)).toBe(`/payments/bounced/${ID}`);
		expect(open('purchase_order_overdue', 'purchase_order', ID)).toBe(`/purchase/orders/${ID}`);
		expect(open('purchase_bill_due', 'purchase_bill', ID)).toBe(`/purchase/bills/${ID}`);
		// a target without a record (or an id that is not a UUID) opens the list, never a path built from it
		expect(open('invoice_overdue', 'invoice')).toBe('/payments/due');
		expect(open('invoice_overdue', 'invoice', '../../x')).toBe('/payments/due');
		expect(open('purchase_bill_due', 'purchase_bill', 'nope')).toBe('/purchase/bills');
		// what a customer owed at the cut-over opens its own record (an opening receivable, not an invoice)
		expect(open('invoice_overdue', 'opening_receivable', ID)).toBe(`/payments/due/opening/${ID}`);
		expect(open('invoice_overdue', 'opening_receivable')).toBe('/payments/due');
		// what the company owed a supplier at the cut-over opens its own record beside the payables (Go 0decdc14); a
		// target without one (or an id that is not a UUID) opens the payables list, never a path built from it
		expect(open('purchase_bill_due', 'opening_payable', ID)).toBe(
			`/purchase/payables/opening/${ID}`
		);
		expect(open('purchase_bill_due', 'opening_payable')).toBe('/purchase/payables');
		expect(open('purchase_bill_due', 'opening_payable', '../../x')).toBe('/purchase/payables');
		// the deep link is never followed: the target alone decides
		expect(
			open('purchase_bill_due', 'opening_payable', undefined, {
				deep_link: `/purchase/payables/opening/${ID}`
			})
		).toBe('/purchase/payables');
		// a target notice opens this month's targets
		expect(open('target_set', 'targets')).toBe('/reports/targets/month');
	});

	it('opens the job-work challan whose goods are due back', () => {
		expect(open('purchase_job_work_return_due', 'job_work_challan', ID)).toBe(
			`/purchase/job-work/${ID}`
		);
		// a target without a usable record opens the list, never a path built from it
		expect(open('purchase_job_work_return_due', 'job_work_challan', '../../x')).toBe(
			'/purchase/job-work'
		);
		expect(categoryEntry('purchase_job_work_return_due').group).toBe('stock');
	});

	it('an export notice carries its export id and opens no page', () => {
		const n = notice({ category: 'export', target: { kind: 'export', id: ID } });
		expect(targetExport(n)).toBe(ID);
		expect(categoryEntry('export').href(n)).toBeNull();
		expect(categoryEntry('export').group).toBe('work');
	});

	it('a target without a UUID opens nothing', () => {
		const aimed = (id?: string): ReturnType<typeof notice> => ({
			...notice(),
			target: id === undefined ? { kind: 'export' } : { kind: 'export', id }
		});
		expect(targetExport(aimed('../../x'))).toBeNull();
		expect(targetExport(aimed())).toBeNull();
	});

	it('opens Account → Security for an email-change notice (no id: the member reads their own request there)', () => {
		expect(open('email_change', 'account')).toBe('/settings/account/security');
	});

	it('opens a waiting email-change request where its decider decides it (a request id may stand in the URL)', () => {
		// a company approver: the Approvals app's Email changes queue, the request open
		expect(open('approval_requested', 'email_change_request', ID)).toBe(
			`/approvals/queue/email-changes/${ID}`
		);
		// LeadKart staff: the People app's queue of requests, the request open
		expect(open('approval_requested', 'staff_email_change_request', ID)).toBe(
			`/operator/email-change-requests/${ID}`
		);
		// a target without a usable record opens the queue, never a path built from it
		expect(open('approval_requested', 'email_change_request')).toBe(
			'/approvals/queue/email-changes'
		);
		expect(open('approval_requested', 'staff_email_change_request', '../x')).toBe(
			'/operator/email-change-requests'
		);
	});

	it('opens an approval request in its box (by the category) and kind (read from the web route Go names)', () => {
		const href = (category: string, deep_link: string | undefined) =>
			open(category, 'approval_request', ID, { deep_link });
		expect(href('approval_requested', `/approvals/queue/write-offs/${ID}`)).toBe(
			`/approvals/queue/write-offs/${ID}`
		);
		expect(href('approval_decided', `/approvals/mine/discounts/${ID}`)).toBe(
			`/approvals/mine/discounts/${ID}`
		);
		// anything that is not that exact shape is never followed: the kind is unknown, so the box's discounts
		expect(href('approval_requested', 'https://evil.example/approvals/queue/discounts/x')).toBe(
			'/approvals/queue/discounts'
		);
		expect(href('approval_decided', undefined)).toBe('/approvals/mine/discounts');
		// a link into the other box is not this notice's
		expect(href('approval_requested', `/approvals/mine/discounts/${ID}`)).toBe(
			'/approvals/queue/discounts'
		);
	});

	it("a leaver's hand-over opens what each recipient has to do", () => {
		const href = (kind: Kind, id?: string) => open('member_handover', kind, id);
		// the new owner of the leads sees the book they were handed, in their own leads
		expect(href('lead_handover', ID)).toBe(`/leads/mine?handover=${ID}`);
		// the leaver's manager sees the leads still with inactive owners
		expect(href('leads')).toBe('/leads/handover');
		// the admin who deactivated sees the team; the approver the permission requests now theirs
		expect(href('team')).toBe('/settings/users');
		expect(href('permission_requests')).toBe('/approvals/queue/permissions');
		// a task opens beside the list; the tasks digest opens the list
		expect(href('tasks')).toBe('/tasks');
		expect(href('work_item', ID)).toBe(`/tasks/${ID}`);
		expect(href('work_item', 'not-an-id')).toBeNull();
	});

	it('names an account-security notice and gives it its own icon, with no page of its own', () => {
		const entry = categoryEntry('account_security');
		expect(entry.labelKey).toBe('notifications.category.account_security');
		expect(entry.href({ ...notice(), category: 'account_security', target: undefined })).toBeNull();
	});

	// owner decision 4 (2026-12-08): a person still in the company signed in to another one; the notice opens that
	// member in Team as page state, never with the id in the URL (rule 10)
	it('opens the member who signed in elsewhere in Team, the id as page state only', () => {
		const n: ReturnType<typeof notice> = {
			...notice(),
			category: 'member_signed_in_elsewhere',
			target: { kind: 'team_member', id: ID }
		};
		const entry = categoryEntry('member_signed_in_elsewhere');
		expect(entry.labelKey).toBe('notifications.category.member_signed_in_elsewhere');
		expect(entry.href(n)).toBe('/settings/users');
		expect(entry.pane(n)).toEqual({ key: 'member', id: ID });
		// no pane for anything but a UUID, and none for a kind that is a page or a record with a path
		for (const id of ['../../x', 'not-a-uuid', undefined])
			expect(
				entry.pane({ ...notice(), target: { kind: 'team_member', id } }),
				String(id)
			).toBeNull();
		expect(
			categoryEntry('lead_assigned').pane({
				...notice(),
				target: { kind: 'lead', id: ID }
			})
		).toBeNull();
	});

	it('opens nothing for a notice with no target, and nothing for a kind this build does not know', () => {
		for (const category of ['work_item_assigned', 'work_item_overdue', 'reminder'] as const)
			expect(
				categoryEntry(category).href({ ...notice({ category }), target: undefined }),
				category
			).toBeNull();
		expect(
			categoryEntry('order_confirmed').href({
				...notice({ category: 'order_confirmed' }),
				// @ts-expect-error a target kind this build does not know
				target: { kind: 'hologram', id: ID }
			})
		).toBeNull();
	});

	it('writes only a UUID into a path: anything else is no link (a lead notice; an order opens its list)', () => {
		for (const id of ['../../users', 'not-a-uuid', '', undefined]) {
			expect(open('lead_assigned', 'lead', id), String(id)).toBeNull();
			expect(open('order_confirmed', 'order', id), String(id)).toBe('/orders/orders');
		}
	});

	it('shows a category it has never heard of generically, with no link, and the contract still parses it', () => {
		const entry = categoryEntry('visit_due');
		expect(entry.labelKey).toBe('notifications.category.other');
		expect(entry.href(notice())).toBeNull();
		// a prototype key is not a category
		expect(categoryEntry('toString').labelKey).toBe('notifications.category.other');
		const wire = { ...fakeNotification(), category: 'visit_due' };
		expect(notificationSchema.safeParse(wire).success).toBe(true);
	});
});

describe('groupByDay', () => {
	// 2026-11-30 10:00 in India
	const NOW = new Date('2026-11-30T04:30:00Z');
	const at = (iso: string, over: Parameters<typeof fakeNotification>[0] = {}) =>
		notice({ created_at: iso, state: 'read', read_at: iso, ...over });

	it('groups by the business day, not the browser day, keeping the order Go sent', () => {
		const groups = groupByDay(
			[
				at('2026-11-30T03:00:00Z', { id: '10000000-0000-4000-8000-000000000001' }), // 8:30 am today
				at('2026-11-29T20:00:00Z', { id: '10000000-0000-4000-8000-000000000002' }), // 1:30 am today (IST)
				at('2026-11-29T17:00:00Z', { id: '10000000-0000-4000-8000-000000000003' }), // 10:30 pm yesterday
				at('2026-11-20T05:00:00Z', { id: '10000000-0000-4000-8000-000000000004' })
			],
			NOW
		);
		expect(groups.map((g) => [g.day, g.relative, g.rows.length])).toEqual([
			['2026-11-30', 'today', 2],
			['2026-11-29', 'yesterday', 1],
			['2026-11-20', null, 1]
		]);
		expect(groups[0]!.rows[1]!.time).toMatch(/1:30\s?am/i);
	});

	it('marks the unread ones (Go leaves the dismissed out, so every notice of a page is a row)', () => {
		const groups = groupByDay(
			[notice({ created_at: '2026-11-30T03:00:00Z', state: 'unread' }), at('2026-11-30T01:00:00Z')],
			NOW
		);
		expect(groups).toHaveLength(1);
		expect(groups[0]!.rows.map((r) => r.unread)).toEqual([true, false]);
	});

	it('carries the title, the category name, and no body when Go sent a blank one', () => {
		const [group] = groupByDay(
			[notice({ category: 'lead_assigned', title: 'A new lead was assigned to you', body: '  ' })],
			new Date(NOW)
		);
		const row = group?.rows[0];
		expect(row?.title).toBe('A new lead was assigned to you');
		expect(row?.body).toBeNull();
		expect(row?.categoryKey).toBe('notifications.category.lead_assigned');
	});

	it('is empty for an empty inbox', () => {
		expect(groupByDay([], NOW)).toEqual([]);
	});
});

describe('projecting a write into the loaded pages', () => {
	const pages = (...states: NotificationDto['state'][]) => ({
		pages: [{ items: states.map((state) => notice({ state })) }],
		pageParams: [undefined]
	});

	it('reading flips only an unread notice, mark all read every unread one', () => {
		const data = pages('unread', 'read', 'unread');
		const [first] = data.pages[0]!.items;
		const read = (d: typeof data, id: string) =>
			withNoticeState(d, id, 'read').pages[0]!.items.map((n) => n.state);
		expect(read(data, first!.id)).toEqual(['read', 'read', 'unread']);
		expect(withAllRead(data).pages[0]!.items.map((n) => n.state)).toEqual(['read', 'read', 'read']);
	});

	it('dismissing takes the notice out of the pages, as Go leaves it out of the next read', () => {
		const data = pages('unread', 'read', 'unread');
		const [, second] = data.pages[0]!.items;
		const left = withNoticeState(data, second!.id, 'dismissed').pages[0]!.items;
		expect(left.map((n) => n.id)).toEqual([
			data.pages[0]!.items[0]!.id,
			data.pages[0]!.items[2]!.id
		]);
	});

	it('leaves the cached value untouched (a snapshot is restored on failure)', () => {
		const data = pages('unread');
		withAllRead(data);
		withNoticeState(data, data.pages[0]!.items[0]!.id, 'dismissed');
		expect(data.pages[0]!.items).toHaveLength(1);
		expect(data.pages[0]!.items[0]!.state).toBe('unread');
	});
});
