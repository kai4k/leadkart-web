/**
 * The category table (one entry per Go category, unknown ones generic and linkless, links built only from a record
 * id) and the day grouping (the company's business day, newest first, dismissed notices left out).
 */
import { describe, expect, it, vi } from 'vitest';

// `resolve` fills the route's params the way Kit does (the stub keeps the template)
vi.mock('$app/paths', async () => ({
	resolve: (await import('../../helpers/kit-resolve.ts')).fillRoute
}));

import { CATEGORIES, categoryEntry } from '#lib/features/notifications/categories.ts';
import { notificationSchema, type NotificationDto } from '#lib/features/notifications/schemas.ts';
import {
	groupByDay,
	showsARow,
	withAllRead,
	withNoticeState
} from '#lib/features/notifications/view-models.ts';
import { NotificationDto as GeneratedNotification } from '../../../../src/lib/api/generated/openapi-zod.ts';
import { fakeNotification } from '../../../support/fake/vitest.ts';

const ID = '3f1c2b4a-5d6e-4f70-8a91-b2c3d4e5f607';
const notice = (over: Parameters<typeof fakeNotification>[0] = {}): NotificationDto =>
	fakeNotification(over);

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

	it('opens a lead, an order, or the stock view that lists the notice', () => {
		const href = (category: string, over = {}) =>
			categoryEntry(category).href(notice({ category, source_entity_id: ID, ...over } as never));
		expect(href('lead_assigned')).toBe(`/leads/${ID}`);
		expect(href('lead_converted')).toBe(`/leads/${ID}`);
		expect(href('order_confirmed')).toBe(`/orders/orders/${ID}`);
		expect(href('order_delivered')).toBe(`/orders/orders/${ID}`);
		// a stock notice names a batch or a product by a composite key: it opens the view that lists it
		expect(href('stock_expiring', { source_entity_id: `${ID}:30` })).toBe('/inventory/expiring');
		expect(href('stock_below_reorder')).toBe('/inventory/low');
		// a batch already expired on hand is not in the expiring view (sellable batches only): it opens the catalogue
		expect(
			href('stock_expiring', {
				source_entity_type: 'batch_expiry_tier',
				source_entity_id: `${ID}:30`
			})
		).toBe('/inventory/expiring');
		expect(
			href('stock_expiring', { source_entity_type: 'batch_expired', source_entity_id: ID })
		).toBe('/inventory/medicines');
	});

	it('opens the invoice, the bounced cheque, the purchase order or the bill a backlog notice is about', () => {
		const href = (category: string, source_entity_id: string) =>
			categoryEntry(category).href(notice({ category, source_entity_id } as never));
		// the receivable and purchase scans key their notice by the record and the day it was raised
		expect(href('invoice_due_soon', `${ID}:2026-11-30`)).toBe(`/payments/due/${ID}`);
		expect(href('invoice_overdue', `${ID}:2026-11-30`)).toBe(`/payments/due/${ID}`);
		expect(href('cheque_bounced', ID)).toBe(`/payments/bounced/${ID}`);
		expect(href('purchase_order_overdue', `${ID}:2026-11-30`)).toBe(`/purchase/orders/${ID}`);
		expect(href('purchase_bill_due', `${ID}:2026-11-30`)).toBe(`/purchase/bills/${ID}`);
		// a key that does not start with a record id opens the list, never a path built from it
		expect(href('invoice_overdue', '../../x:2026-11-30')).toBe('/payments/due');
		expect(href('purchase_bill_due', 'nope')).toBe('/purchase/bills');
		// a target notice opens this month's targets
		expect(href('target_set', `${ID}@3`)).toBe('/reports/targets/month');
	});

	it('opens an approval request in its box and kind, read from the web route Go names, else the box', () => {
		const href = (category: string, deep_link: string | undefined) =>
			categoryEntry(category).href(
				notice({
					category,
					source_entity_type: 'approval_request',
					source_entity_id: ID,
					deep_link
				} as never)
			);
		expect(href('approval_requested', `/approvals/queue/write-offs/${ID}`)).toBe(
			`/approvals/queue/write-offs/${ID}`
		);
		expect(href('approval_decided', `/approvals/mine/discounts/${ID}`)).toBe(
			`/approvals/mine/discounts/${ID}`
		);
		// anything that is not that exact shape is never followed: the caller's box of the kind is unknown
		expect(href('approval_requested', 'https://evil.example/approvals/queue/discounts/x')).toBe(
			'/approvals/queue/discounts'
		);
		expect(href('approval_decided', undefined)).toBe('/approvals/mine/discounts');
	});

	it("a leaver's hand-over opens what each recipient has to do", () => {
		const href = (source_entity_type: string) =>
			categoryEntry('member_handover').href(
				notice({ category: 'member_handover', source_entity_type, source_entity_id: ID } as never)
			);
		// the new owner of the leads sees the book they were handed, in their own leads
		expect(href('member_handover_receiver_leads')).toBe(`/leads/mine?handover=${ID}`);
		// the leaver's manager sees the leads still with inactive owners
		expect(href('member_handover_lead')).toBe('/leads/handover');
		// the admin who deactivated sees the team; the approver the permission requests now theirs
		expect(href('member_handover_admin')).toBe('/settings/users');
		expect(href('member_handover_approver')).toBe('/approvals/queue/permissions');
		// tasks have no page in this build; a report's new manager needs none
		expect(href('member_handover_receiver_tasks')).toBeNull();
		expect(href('member_handover_report')).toBeNull();
	});

	it('opens nothing for the categories this build has no page for', () => {
		for (const category of ['work_item_assigned', 'work_item_overdue', 'reminder'] as const)
			expect(categoryEntry(category).href(notice({ category })), category).toBeNull();
	});

	it('writes only a UUID into a path: anything else is no link (a lead notice, an order opens its list)', () => {
		for (const id of ['../../users', 'not-a-uuid', '', undefined]) {
			const lead = notice({ category: 'lead_assigned', source_entity_id: id });
			expect(categoryEntry('lead_assigned').href(lead), String(id)).toBeNull();
			const order = notice({ category: 'order_confirmed', source_entity_id: id });
			expect(categoryEntry('order_confirmed').href(order), String(id)).toBe('/orders/orders');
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

	it('leaves dismissed notices out, and marks the unread ones', () => {
		const groups = groupByDay(
			[
				notice({ created_at: '2026-11-30T03:00:00Z', state: 'unread' }),
				notice({
					created_at: '2026-11-30T02:00:00Z',
					state: 'dismissed',
					dismissed_at: '2026-11-30T03:30:00Z'
				}),
				at('2026-11-30T01:00:00Z')
			],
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

describe('what a page shows', () => {
	it('a page of only dismissed notices shows no row (so the sentinel stops there)', () => {
		const dismissed = notice({ state: 'dismissed', dismissed_at: '2026-11-30T03:30:00Z' });
		expect(showsARow({ items: [dismissed, dismissed] })).toBe(false);
		expect(showsARow({ items: [dismissed, notice({ state: 'read' })] })).toBe(true);
		expect(showsARow({ items: [] })).toBe(false);
		expect(groupByDay([dismissed, dismissed], new Date('2026-11-30T04:30:00Z'))).toEqual([]);
	});
});

describe('projecting a write into the loaded pages', () => {
	const pages = (...states: NotificationDto['state'][]) => ({
		pages: [{ items: states.map((state) => notice({ state })) }],
		pageParams: [undefined]
	});

	it('reading flips only an unread notice, dismissing flips any, mark all read every unread one', () => {
		const data = pages('unread', 'read', 'unread');
		const [first, second] = data.pages[0]!.items;
		const read = (d: typeof data, id: string, s: 'read' | 'dismissed') =>
			withNoticeState(d, id, s).pages[0]!.items.map((n) => n.state);
		expect(read(data, first!.id, 'read')).toEqual(['read', 'read', 'unread']);
		expect(read(data, second!.id, 'dismissed')).toEqual(['unread', 'dismissed', 'unread']);
		expect(withAllRead(data).pages[0]!.items.map((n) => n.state)).toEqual(['read', 'read', 'read']);
	});

	it('leaves the cached value untouched (a snapshot is restored on failure)', () => {
		const data = pages('unread');
		withAllRead(data);
		expect(data.pages[0]!.items[0]!.state).toBe('unread');
	});
});
