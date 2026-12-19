/**
 * The words of the Home lists: every line is built from structured fields with the locale's own messages, so a
 * test reads the real copy. A kind the web has no words for is dropped, never shown as a raw key.
 */
import { get } from 'svelte/store';
import { _ } from 'svelte-i18n';
import { describe, expect, it } from 'vitest';
import { homeSummary } from '../../../support/home-fixtures.ts';
import { fakeHomeSummary } from '../../../support/fake/vitest.ts';
import { meterWidgetOf } from '#lib/features/home/meter-widgets.ts';
import { relativeTime } from '#lib/utils/format.ts';
import {
	purchaseWidget,
	rowWidgetOf,
	shownFooter,
	TODAY_ROWS
} from '#lib/features/home/row-widgets.ts';
import {
	activityRow,
	approvalRow,
	flagChip,
	invoiceToRaiseRow,
	myReminderRow,
	roadRow,
	stockAlertRow,
	todayRow,
	translator,
	waited
} from '#lib/features/home/row-views.ts';

const t = () => translator(get(_));

// approvals design 2026-11-29: the reserved kinds go live, each opening its own queue
describe('approvalRow', () => {
	it('words a permission request, a discount override and a write-off, each leading to its queue', () => {
		expect(
			approvalRow({ id: 'p1', kind: 'permission', requester_name: 'Ravi' }, t())
		).toMatchObject({
			to: 'approvals',
			path: 'p1',
			title: 'Ravi: permission request',
			sub: 'Waiting for you'
		});
		expect(
			approvalRow(
				{
					id: 'd1',
					kind: 'discount_override',
					requester_name: 'Amit',
					ref: 'QT-0935',
					detail_pct: 8,
					limit_pct: 5
				},
				t()
			)
		).toMatchObject({
			to: 'discountApprovals',
			title: 'Amit: discount override',
			sub: '8% asked, limit 5% · QT-0935'
		});
		expect(
			approvalRow(
				{
					id: 'w1',
					kind: 'write_off',
					requester_name: 'Neha',
					ref: 'SO-1042',
					amount_paise: 45_000
				},
				t()
			)
		).toMatchObject({
			to: 'writeOffApprovals',
			title: 'Neha: write-off',
			sub: expect.stringContaining('SO-1042')
		});
	});

	it('words an email change and opens it in the Email changes queue (ADR 0078)', () => {
		expect(
			approvalRow({ id: 'e1', kind: 'email_change', requester_name: 'Meena' }, t())
		).toMatchObject({
			to: 'emailChangeApprovals',
			path: 'e1',
			person: 'Meena',
			title: 'Meena: email change',
			sub: 'Wants a different sign-in email'
		});
	});
});

describe('todayRow', () => {
	/** The Today row of `kind` on the Home Go sends it to. */
	const today = (home: 'owner' | 'office', kind: string) =>
		homeSummary(home).widgets.today!.items.find((r) => r.kind === kind)!;

	it('words a follow-up line: the count, then the first name, place and time', () => {
		// the rep's kind (Go sends it to no other Home); 11:30 on the reference day, in the machine's own zone
		const row = todayRow(
			{
				id: 'f1',
				kind: 'follow_ups_to_call',
				flag: null,
				subject: {
					name: 'Dr. Mehta',
					place: 'Pune',
					at: new Date(2026, 10, 24, 11, 30).toISOString(),
					items: 12
				},
				amount_paise: null
			},
			t()
		)!;
		expect(row.title).toBe('12 follow-ups to call');
		expect(row.sub).toBe('First: Dr. Mehta, Pune at 11:30');
		expect(row.app).toBe('leads');
	});

	it('words the members still without next month’s target, and leads to Reports', () => {
		const row = todayRow(
			{
				id: 'targets_to_set',
				kind: 'targets_to_set',
				flag: null,
				subject: { items: 3 },
				amount_paise: null
			},
			t()
		)!;
		expect(row.title).toBe('3 members need a target for next month');
		expect(row.sub).toBe('Set them under Reports');
		expect(row.app).toBe('reports');
	});

	it('words the oldest order and how long it has waited', () => {
		const row = todayRow(today('office', 'orders_to_pack'), t())!;
		expect(row.title).toBe('7 orders to pack');
		expect(row.sub).toBe('Oldest: SO-1048, waiting 2 hrs');
	});

	it('puts a status in words next to an overdue line (red), never colour alone', () => {
		const row = todayRow(today('owner', 'overdue_to_collect'), t())!;
		// the chip says "Overdue", so the title keeps its width for the number
		expect(row.title).toBe('₹1,80,000 to collect');
		expect(row.chip).toEqual({ tone: 'danger', label: 'Overdue' });
	});

	it('says how many days an expiring batch has (amber)', () => {
		const row = todayRow(today('owner', 'batch_expiring'), t())!;
		expect(row.title).toBe('PCM-2211 expires in Dec');
		expect(row.sub).toBe('Paracip 500 · 1,240 boxes left');
		expect(row.chip).toEqual({ tone: 'warning', label: '37 days' });
	});

	it('words one approvals line per kind, each with its own count, opening its section of the queue', () => {
		const line = (kind: string, items: number) =>
			todayRow(
				{
					id: kind,
					kind,
					flag: null,
					subject: { name: 'Ravi', ref: 'QT-0935', items },
					amount_paise: null
				},
				t()
			)!;
		expect(line('discount_requests', 3)).toMatchObject({
			title: '3 discounts to approve',
			sub: 'Oldest: Ravi, QT-0935',
			to: 'discountApprovals',
			app: 'orders'
		});
		expect(line('write_off_requests', 1)).toMatchObject({
			title: '1 write-off to approve',
			to: 'writeOffApprovals'
		});
		expect(line('permission_requests', 2)).toMatchObject({
			title: '2 permission requests',
			to: 'approvals'
		});
	});

	it('words the two cheque lines of the register and leads them to Payments', () => {
		const deposit = todayRow(
			{
				id: 'c1',
				kind: 'cheques_to_deposit',
				flag: 'late',
				subject: { name: 'Sai Medicals', ref: '004521', place: 'HDFC Bank', items: 3 },
				amount_paise: 4_500_000
			},
			t()
		)!;
		expect(deposit).toMatchObject({
			app: 'payments',
			to: 'chequesToDeposit',
			title: '3 cheques to deposit'
		});
		expect(deposit.sub).toBe('₹45,000 · Oldest: Sai Medicals, HDFC Bank · 004521');
		expect(deposit.chip?.tone).toBe('danger');
		const notice = todayRow(
			{
				id: 'c2',
				kind: 'cheque_notices_due',
				flag: 'overdue',
				subject: { name: 'Verma Pharma', ref: '007001', days: -2, items: 1 },
				amount_paise: null
			},
			t()
		)!;
		expect(notice.to).toBe('chequesBounced');
		expect(notice.title).toBe('1 demand notice to send');
		expect(notice.chip?.tone).toBe('danger');
	});

	it('the owner sees the open bounces as a neutral count, led to the Bounced list', () => {
		const row = todayRow(
			{
				id: 'c3',
				kind: 'cheques_bounced',
				flag: null,
				subject: { name: 'Verma Pharma', ref: '007001', items: 3 },
				amount_paise: 1_250_000
			},
			t()
		)!;
		expect(row).toMatchObject({ app: 'payments', to: 'chequesBounced' });
		expect(row.title).toBe('3 bounced cheques are open');
		expect(row.sub).toBe('₹12,500 · Latest: Verma Pharma · 007001');
		expect(row.chip).toBeUndefined();
	});

	it('recent activity is a payment received, the one kind Go sends', () => {
		const item = homeSummary('owner').widgets.recent_activity!.items[0]!;
		expect(activityRow(item, t())).toMatchObject({ title: 'Ravi Pharma paid ₹12,000' });
		expect(activityRow({ ...item, kind: 'discount_requested' } as never, t())).toBeUndefined();
	});

	it('drops a kind it has no words for', () => {
		expect(
			todayRow({ id: 'x', kind: 'something_new', flag: null, subject: {}, amount_paise: null }, t())
		).toBeUndefined();
	});
});

describe('stockAlertRow', () => {
	it('words the three alerts and the chip of each', () => {
		const [expiring, expired] = homeSummary('office').widgets.stock_alerts!.items;
		// a low-stock row is not in the fixture (Go sends two alerts a card): the row as Go words it
		const low = {
			id: 'c0ffee00-0000-4000-8000-000000000023',
			kind: 'low_stock',
			flag: 'low',
			subject: { product: 'Levocet-M', boxes: 1150, items: 1200 }
		} as NonNullable<typeof expiring>;
		expect(stockAlertRow(expiring!, t())).toMatchObject({
			title: 'PCM-2211 · Paracip 500',
			sub: '1,240 boxes · send these first',
			chip: { tone: 'warning', label: '37 days' }
		});
		expect(stockAlertRow(expired!, t())).toMatchObject({
			sub: '96 left · write-off waits for the owner',
			chip: { tone: 'danger', label: 'Expired' }
		});
		expect(stockAlertRow(low, t())).toMatchObject({
			title: 'Levocet-M',
			sub: '1,150 left · reorder at 1,200',
			chip: { tone: 'warning', label: 'Low' }
		});
	});
});

describe('flagChip and waited', () => {
	it('has no chip for no flag', () => {
		expect(flagChip(null, undefined, t())).toBeUndefined();
		expect(flagChip(undefined, undefined, t())).toBeUndefined();
	});
	it('colours an expired batch red, in the tier Go puts it in with overdue (GOR-M2); expiring stays amber', () => {
		expect(flagChip('expired', undefined, t())?.tone).toBe('danger');
		expect(flagChip('expired', undefined, t())?.tone).toBe(
			flagChip('overdue', undefined, t())?.tone
		);
		expect(flagChip('expiring', 30, t())?.tone).toBe('warning');
	});
	it('reads minutes below an hour and hours above', () => {
		expect(waited(35, t())).toBe('35 min');
		expect(waited(120, t())).toBe('2 hrs');
		expect(waited(60, t())).toBe('1 hr');
	});
});

describe('roadRow', () => {
	const [first] = homeSummary('office').widgets.on_the_road!.items;

	it('reads the docket number and the customer, never the note’s uuid', () => {
		const row = roadRow(first!, t());
		expect(row.title).toBe('Latur');
		expect(row.sub).toBe('CN-5507 · Sanjivani Medicals');
		expect(row.sub).not.toContain(first!.id);
		expect(row.chip).toEqual({ tone: 'danger', label: '2 days late' });
	});

	it('is just the customer when the note has no docket number yet', () => {
		const { ref: _ref, ...noDocket } = first!;
		expect(roadRow(noDocket, t()).sub).toBe('Sanjivani Medicals');
	});
});

describe('invoiceToRaiseRow', () => {
	it('carries the amount whole, the place and the item count, and 24 h+ when it waited', () => {
		const item = homeSummary('accounts').widgets.invoices_to_raise!.items[0]!;
		expect(invoiceToRaiseRow(item, t())).toMatchObject({
			title: 'Sai Medicals',
			sub: 'SO-1047 · Pune · 6 items',
			amount: '₹42,300',
			chip: { tone: 'warning', label: '24 h+' }
		});
	});
});

describe('the keyed cards', () => {
	it('builds every list card of every Home with a title and rows, and nothing raw', () => {
		const keys = [
			['owner', 'today'],
			['owner', 'approvals'],
			['owner', 'recent_activity'],
			['office', 'stock_alerts'],
			['office', 'on_the_road'],
			['rep', 'follow_ups'],
			['rep', 'my_orders'],
			['accounts', 'invoices_to_raise'],
			['accounts', 'payment_reminders']
		] as const;
		for (const [kind, key] of keys) {
			const data = homeSummary(kind).widgets[key];
			const card = rowWidgetOf(key, data, t(), new Date(2026, 10, 24, 10, 42))!;
			expect(card, `${kind}/${key}`).not.toBeNull();
			expect(card.rows.length, `${kind}/${key} rows`).toBeGreaterThan(0);
			for (const row of card.rows) {
				expect(`${row.title} ${row.sub ?? ''}`, `${kind}/${key}`).not.toMatch(/home\.|\{|\}/);
			}
		}
	});

	it('Today shows its first TODAY_ROWS kinds in Go’s order and says how many more there are', () => {
		const items = Array.from({ length: TODAY_ROWS + 3 }, (_, i) => ({
			id: `k${i}`,
			kind: 'permission_requests',
			flag: null,
			subject: { name: 'Ravi', items: i + 1 },
			amount_paise: null
		}));
		const card = rowWidgetOf('today', { count: items.length, items }, t())!;
		expect(card.rows.map((r) => r.id)).toEqual(items.slice(0, TODAY_ROWS).map((r) => r.id));
		// nothing is hidden: "3 more to do" opens the whole list, in Go's order, in a sheet
		expect(card.more?.label).toBe('3 more to do');
		expect(card.more?.rows.map((r) => r.id)).toEqual(items.map((r) => r.id));
		expect(card.more?.title).toBe('To do today');
		expect(card.footer).toBeUndefined();
		const few = rowWidgetOf('today', { count: 2, items: items.slice(0, 2) }, t())!;
		expect(few.more).toBeUndefined();
	});

	it('words the Purchase summary as counters, the most urgent first, zero left out, at the list cards’ cap', () => {
		const card = purchaseWidget(
			{
				orders_awaiting: 9,
				orders_late: 2,
				orders_due_today: 0,
				receipts_to_bill: 4,
				bills_held: 1,
				materials_below_reorder: 3
			},
			t()
		);
		expect(card.title).toBe('Purchase');
		// late orders, held bills, due today, receipts to bill, materials low: the first two that are not zero
		expect(card.rows.map((r) => r.id)).toEqual(['orders_late', 'bills_held']);
		expect(card.rows[0]).toMatchObject({
			app: 'purchase',
			to: 'purchaseOrders',
			title: '2 purchase orders are late',
			chip: { tone: 'danger' }
		});
		expect(card.rows[1]).toMatchObject({
			to: 'purchaseBills',
			title: '1 bill is held for a rate difference'
		});
		expect(card.footer?.action?.link).toBe('purchase');
		const quiet = purchaseWidget({ orders_late: 0, bills_held: 0 }, t());
		expect(quiet.rows).toEqual([]);
		expect(quiet.empty).toBe('Nothing waits on a supplier.');
		// a section the caller may not read is absent from Go's answer: never a row
		expect(purchaseWidget({ receipts_to_bill: 5 }, t()).rows.map((r) => r.id)).toEqual([
			'receipts_to_bill'
		]);
	});

	it('answers null for a key that is not a list card', () => {
		expect(rowWidgetOf('campus', {}, t())).toBeNull();
		expect(meterWidgetOf('today', {}, t())).toBeNull();
	});

	it('ends every list card but Today with "View all" into its app, with a total only where the target lists that same set (RR2-M2)', () => {
		const now = new Date(2026, 10, 24, 10, 42);
		const footerOf = (kind: 'owner' | 'office' | 'rep' | 'accounts', key: never) => {
			const action = rowWidgetOf(key, homeSummary(kind).widgets[key], t(), now)!.footer?.action;
			return action && { label: action.label, link: action.link };
		};
		expect(footerOf('owner', 'today' as never)).toBeUndefined();
		expect(footerOf('owner', 'recent_activity' as never)).toEqual({
			label: 'View all',
			link: 'payments'
		});
		expect(footerOf('office', 'stock_alerts' as never)).toEqual({
			label: 'View all',
			link: 'stock'
		});
		expect(footerOf('office', 'on_the_road' as never)).toEqual({
			label: 'View all',
			link: 'dispatch'
		});
		expect(footerOf('rep', 'my_orders' as never)).toEqual({ label: 'View all', link: 'orders' });
		// Go counts the reminders due today; the Leads app lists leads: no number the click does not open
		expect(footerOf('rep', 'follow_ups' as never)).toEqual({ label: 'View all', link: 'leads' });
		// Go counts the packed orders; the link opens the orders list filtered to packed: the same set
		expect(footerOf('accounts', 'invoices_to_raise' as never)).toEqual({
			label: 'View all 11',
			link: 'invoicesToRaise'
		});
		// the Due list filtered to overdue lists the invoices a reminder is for (RCV-M23)
		expect(footerOf('accounts', 'payment_reminders' as never)).toEqual({
			label: 'View all',
			link: 'overdueInvoices'
		});
	});

	it('names each "View all" with its card, so a screen reader’s link list tells them apart (RR2-M7)', () => {
		const now = new Date(2026, 10, 24, 10, 42);
		const names = (['owner', 'office', 'rep', 'accounts'] as const).flatMap((kind) =>
			Object.entries(homeSummary(kind).widgets).flatMap(([key, data]) => {
				const action = rowWidgetOf(key as never, data, t(), now)?.footer?.action;
				return action ? [{ kind, name: action.name, label: action.label }] : [];
			})
		);
		expect(names.length).toBeGreaterThan(4);
		for (const kind of ['owner', 'office', 'rep', 'accounts'] as const) {
			const mine = names.filter((n) => n.kind === kind).map((n) => n.name);
			expect(new Set(mine).size, kind).toBe(mine.length);
		}
		for (const { name, label } of names) {
			// the visible words come first in the name (WCAG 2.5.3, label in name)
			expect(name.startsWith(label), name).toBe(true);
			expect(name.length).toBeGreaterThan(label.length);
		}
		const approvals = rowWidgetOf('approvals', homeSummary('owner').widgets.approvals, t(), now)!;
		expect(approvals.footer?.action?.name).toBe('View all 2, Approvals waiting');
	});

	it('says "100+" in View all when Go counted past its bound', () => {
		const data = fakeHomeSummary({
			kind: 'owner',
			widgets: { approvals: { count: 100, count_capped: true, items: [] } }
		}).widgets.approvals;
		expect(rowWidgetOf('approvals', data, t())!.footer?.action?.label).toBe('View all 100+');
	});

	it('says how long the oldest approval has waited, with yesterday spelled out', () => {
		const data = homeSummary('owner').widgets.approvals;
		const card = rowWidgetOf('approvals', data, t(), new Date(2026, 10, 24, 10, 42))!;
		expect(card.footer?.note).toBe('Oldest: yesterday, 18:05');
		expect(card.meta).toBe('2 for you');
	});

	it('reads a capped approvals count as "100+": Go counts to 100 and says when more wait (count_capped)', () => {
		const now = new Date(2026, 10, 24, 10, 42);
		const approvals = (over: { count: number; count_capped?: boolean }) =>
			fakeHomeSummary({ kind: 'owner', widgets: { approvals: { ...over, items: [] } } }).widgets
				.approvals;
		expect(
			rowWidgetOf('approvals', approvals({ count: 100, count_capped: true }), t(), now)!.meta
		).toBe('100+ for you');
		expect(rowWidgetOf('approvals', approvals({ count: 100 }), t(), now)!.meta).toBe('100 for you');
		expect(
			rowWidgetOf('approvals', approvals({ count: 7, count_capped: false }), t(), now)!.meta
		).toBe('7 for you');
	});

	it('never says nothing waits under a count that says something does (FA-I4)', () => {
		const now = new Date(2026, 10, 24, 10, 42);
		const approvals = (count: number) =>
			fakeHomeSummary({ kind: 'owner', widgets: { approvals: { count, items: [] } } }).widgets
				.approvals;
		expect(rowWidgetOf('approvals', approvals(3), t(), now)!.empty).toBe('');
		expect(rowWidgetOf('approvals', approvals(3), t(), now)!.meta).toBe('3 for you');
		expect(rowWidgetOf('approvals', approvals(0), t(), now)!.empty).toBe(
			'Nothing is waiting for your approval.'
		);
	});

	it('leads to the approver queue, and each request to itself in it, never to the Team list (FA-I5)', () => {
		const now = new Date(2026, 10, 24, 10, 42);
		const data = homeSummary('owner').widgets.approvals!;
		const card = rowWidgetOf('approvals', data, t(), now)!;
		expect(card.footer?.action).toEqual({
			label: 'View all 2',
			name: 'View all 2, Approvals waiting',
			link: 'approvals'
		});
		expect(card.rows.map((r) => [r.to, r.path])).toEqual(
			data.items.map((i) => ['approvals', i.id])
		);
		const line = homeSummary('owner').widgets.today!.items.find(
			(r) => r.kind === 'permission_requests'
		)!;
		const request = todayRow(line, t())!;
		expect(request).toMatchObject({ app: 'team', to: 'approvals' });
		expect(request.path).toBeUndefined();
	});

	it('draws the cheque register as its counters that are not zero, all neutral', () => {
		const card = rowWidgetOf(
			'cheques',
			{
				to_deposit: { count: 3, paise: 4_500_000 },
				post_dated_7d: { count: 0, paise: 0 },
				in_clearing: { count: 1, paise: 100_000 },
				bounced_open: { count: 2, paise: 250_000 }
			},
			t()
		)!;
		expect(card.rows.map((r) => [r.title, r.sub, r.chip])).toEqual([
			['3 cheques to deposit', '₹45,000', undefined],
			['1 cheque in clearing', '₹1,000', undefined],
			['2 bounced cheques still open', '₹2,500', undefined]
		]);
		expect(card.footer?.action?.link).toBe('payments');
		// each counter opens the list it counts, not the app's entry (RCV-M23)
		expect(card.rows.map((r) => r.to)).toEqual([
			'chequesToDeposit',
			'chequesInClearing',
			'chequesBounced'
		]);
	});

	it('colours the ageing buckets by days overdue: not due is neutral, every overdue bucket red', () => {
		const card = meterWidgetOf('payments_age', homeSummary('owner').widgets.payments_age, t())!;
		expect(card.meters.map((m) => [m.label, m.tone, m.valueLabel])).toEqual([
			['Not due yet', 'neutral', '₹2.9L'],
			// the card's title says "days overdue", so a bucket is the range alone: whole in a narrow lane
			['1–30 days', 'danger', '₹1.5L'],
			['31–60 days', 'danger', '₹1.2L'],
			['61–90 days', 'danger', '₹40K'],
			['Over 90 days', 'danger', '₹20K']
		]);
		expect(card.headline).toMatchObject({
			value: '₹6.2L',
			chip: { tone: 'danger', label: '₹1.8L overdue' }
		});
		expect(card.note).toBe('3 customers are more than 30 days overdue');
	});

	it('measures a member against their target when one is set, else against the best seller', () => {
		const card = meterWidgetOf(
			'team_performance',
			homeSummary('owner').widgets.team_performance,
			t()
		)!;
		expect(card.meters[0]).toMatchObject({
			label: 'Priya Nair',
			valueLabel: '₹6.9L of ₹8L',
			value: 69_000_000,
			max: 80_000_000,
			person: true
		});
		expect(card.meters[3]).toMatchObject({
			label: 'Sneha Kulkarni',
			valueLabel: '₹2.2L',
			max: 69_000_000
		});
		// Go's sold_paise is the value of the lines before tax, as top_products' is: both say so
		expect(card.meta).toBe('November, sold so far (before tax)');
	});

	it('sets the owner’s month against the goal and last month’s pace; with no goal it says so', () => {
		const data = homeSummary('owner').widgets.sales_target!;
		const card = meterWidgetOf('sales_target', data, t())!;
		expect(card.title).toBe('Sales against target');
		expect(card.meta).toBe('November, day 24 of 30');
		expect(card.headline?.value).toBe('₹18.4L');
		expect(card.meters[0]).toMatchObject({ label: 'Goal ₹24L', valueLabel: '76%' });
		expect(card.note).toContain('₹5.6L to go');
		expect(card.note).toContain('₹2L ahead of last month');

		const { goal_paise: _goal, ...noGoal } = data;
		const open = meterWidgetOf('sales_target', noGoal, t())!;
		expect(open.meters).toEqual([]);
		expect(open.note).toContain('No targets set');
	});

	it('shows the rep’s own month: sold of target, what is to go and the pace the rest has to hold', () => {
		const card = meterWidgetOf('target', homeSummary('rep').widgets.target, t())!;
		expect(card.title).toBe('My target');
		expect(card.headline?.value).toBe('₹5.1L');
		expect(card.meters[0]).toMatchObject({ label: '₹6.5L', valueLabel: '78%' });
		expect(card.note).toBe('₹1.4L to go, 6 days left, about ₹23K a day');
		const done = meterWidgetOf(
			'target',
			{ period: '2026-11', sold_paise: 70_000_000, target_paise: 65_000_000, days_left: 2 },
			t()
		)!;
		expect(done.note).toBe('Target reached');
	});

	it('shows the packing count and no per-order meters: an order is packed whole', () => {
		const card = meterWidgetOf(
			'packing_progress',
			homeSummary('office').widgets.packing_progress,
			t()
		)!;
		expect(card.headline?.value).toBe('9 of 16');
		expect(card.meters).toEqual([]);
		expect(card.isEmpty).toBe(false);
	});

	it('says "Nothing to pack" only when there is nothing to pack, with no "0 of 0" above it', () => {
		const card = meterWidgetOf('packing_progress', { packed: 0, total: 0, items: [] }, t())!;
		expect(card.isEmpty).toBe(true);
		expect(card.headline).toBeUndefined();
	});

	it('calls a bar card empty when it has no bar', () => {
		const card = meterWidgetOf('top_products', { period: '2026-11', items: [] }, t())!;
		expect(card.isEmpty).toBe(true);
		const full = meterWidgetOf('top_products', homeSummary('owner').widgets.top_products, t())!;
		expect(full.isEmpty).toBe(false);
	});
});

describe('myReminderRow (the rep’s today list: GET /crm/reminders?responsible=me)', () => {
	const base = {
		id: 'r-1',
		leadId: '6f1d0a52-6a56-4c43-9b56-1b8a54f1c3aa',
		kind: 'Callback',
		dueAt: '2026-11-24T05:00:00Z',
		overdue: false,
		standingIn: false
	};

	it('names the reminder by its kind and note, links its lead and says when it is due', () => {
		const row = myReminderRow({ ...base, notes: 'Ring Monday' }, t());
		expect(row.title).toBe('Callback · Ring Monday');
		expect(row.app).toBe('leads');
		expect(row.path).toBe(base.leadId);
		expect(row.sub).toBe(relativeTime(base.dueAt));
		expect(row.chip).toBeUndefined();
	});

	it('a reminder with no note is its kind alone', () => {
		expect(myReminderRow(base, t()).title).toBe('Callback');
	});

	it('flags an overdue one in words, and says when it is a leaver’s held for me', () => {
		const row = myReminderRow({ ...base, overdue: true, standingIn: true }, t());
		expect(row.chip).toEqual({ tone: 'danger', label: 'Overdue' });
		expect(row.sub).toBe(`${relativeTime(base.dueAt)} · Held for a leaver`);
	});
});

describe('shownFooter: the one place a list card’s footer is resolved and gated (RR2-M5)', () => {
	const action = { label: 'View all', name: 'View all, Stock alerts', link: 'stock' as const };
	it('resolves the link to the app’s address for an app the caller may open', () => {
		expect(shownFooter({ action }, { stock: '/inventory' })).toEqual({
			note: undefined,
			action: { label: 'View all', name: 'View all, Stock alerts', href: '/inventory' }
		});
	});
	it('carries the page state the link opens the list with, never in the address', () => {
		const withState = {
			...action,
			link: 'stock' as const,
			state: { followUpsResponsible: 'me' as const }
		};
		expect(shownFooter({ action: withState }, { stock: '/inventory' })?.action).toEqual({
			label: 'View all',
			name: 'View all, Stock alerts',
			href: '/inventory',
			state: { followUpsResponsible: 'me' }
		});
	});
	it('drops the link into an app the caller may not open, and keeps a note', () => {
		expect(shownFooter({ note: 'Oldest: today', action }, {})).toEqual({
			note: 'Oldest: today',
			action: undefined
		});
	});
	it('is no footer at all when neither a note nor a link is left', () => {
		expect(shownFooter({ action }, {})).toBeUndefined();
		expect(shownFooter(undefined, { stock: '/inventory' })).toBeUndefined();
	});
});
