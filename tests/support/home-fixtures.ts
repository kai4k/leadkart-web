/**
 * Realistic Home summaries for the four role Homes (Indian pharma PCD: a company in Pune selling to chemists,
 * clinics and distributors, INR in paise, Go's order states), typed from Go's generated `HomeSummary` (A-1). A widget
 * Go does not build (route, leads nearby) is not here.
 * ONE source for the unit tests and the e2e mock server, so a field added to the contract is added here once.
 * The date is the reference's: Tuesday 24 November 2026, 10:42 IST.
 */
import { canAny, type Capabilities } from '../../src/lib/features/auth/capabilities.ts';
import { P } from '../../src/lib/features/auth/permissions.ts';
import { HOME_LIST_ROWS } from '../../src/lib/features/home/list-rows.ts';
import type {
	HomeKind,
	HomeSummary,
	HomeWidgets,
	PurchaseSummaryDto,
	Row,
	Subject
} from '../../src/lib/features/home/schemas.ts';
import type { ListRemindersResponse } from '../../src/lib/features/leads/schemas.ts';

const rupees = (n: number): number => n * 100;
/** A UUID of the shape Go sends, from a small number. */
const uid = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
/**
 * An instant that reads as `time` on `day` in the machine's own zone, so what a screen prints ("11:30") is the same
 * wherever the test runs (a UTC runner and an IST laptop agree on the text, not on the offset).
 */
const at = (time: string, day = '2026-11-24'): string => {
	const [y, m, d] = day.split('-').map(Number) as [number, number, number];
	const [h, min] = time.split(':').map(Number) as [number, number];
	return new Date(y, m - 1, d, h, min).toISOString();
};
// Go always sends a drill; an empty app draws no link, which is how these cards are pictured
const NO_DRILL = { app: '' };
const AS_OF = at('10:42');

/** A row as Go sends it: `flag` and `amount_paise` are always there, `null` when the row has none. */
const row = (
	n: number,
	kind: string,
	subject: Subject,
	extra: { flag?: Row['flag']; amount_paise?: number } = {}
): Row => ({
	id: uid(n),
	kind,
	flag: extra.flag ?? null,
	subject,
	amount_paise: extra.amount_paise ?? null
});

const queue = (waiting: number, over_24h: number, late: number) => ({ waiting, over_24h, late });

const dispatchPeek = {
	to_send: 5,
	late: 2,
	rows: [
		{ id: uid(401), name: 'Mahalaxmi Medical', ref: 'SO-1040', place: 'Sangli', items: 3 },
		{ id: uid(402), name: 'Shivam Pharma', ref: 'SO-1039', place: 'Latur', items: 6 }
	]
};

/** The caller's own day: the tallest card Go can send (a required report, a day under way). */
const workday: HomeWidgets['workday'] = {
	state: 'working',
	started_at: at('09:12'),
	worked_minutes: 200,
	late: false,
	report_mode: 'required'
};

const owner: HomeWidgets = {
	workday,
	campus: {
		stations: [
			{ key: 'leads', count: 12, attention: 0, queue: queue(11, 3, 0) },
			{ key: 'orders', count: 11, attention: 3, queue: queue(7, 3, 0) },
			{ key: 'stock', count: 7, attention: 2, queue: queue(5, 2, 0) },
			{ key: 'dispatch', count: 5, attention: 2, queue: queue(0, 0, 0) },
			{ key: 'team', count: 2, attention: 0, queue: queue(0, 0, 0) },
			{
				key: 'payments',
				count: 3,
				attention: 3,
				amount_paise: rupees(620000),
				queue: queue(7, 0, 3)
			}
		],
		vans: [
			{ id: uid(501), ref: 'CN-5507', city: 'Latur', late_days: 2 },
			{ id: uid(502), ref: 'CN-5511', city: 'Nagpur', late_days: 0 },
			{ id: uid(503), ref: 'CN-5505', city: 'Kolhapur', late_days: 1 },
			{ id: uid(504), ref: 'CN-5510', city: 'Solapur', late_days: 0 }
		],
		orders_in_today: 23,
		peeks: {
			payments: {
				amount_paise: rupees(620000),
				overdue_paise: rupees(180000),
				overdue_customers: 3,
				came_in_today_paise: rupees(12000),
				rows: [
					{
						id: uid(411),
						name: 'Samarth Agencies',
						ref: 'INV-2041',
						days: 68,
						amount_paise: rupees(60000)
					},
					{
						id: uid(412),
						name: 'Mahalaxmi Medical',
						ref: 'INV-2098',
						days: 47,
						amount_paise: rupees(52800)
					},
					{
						id: uid(413),
						name: 'City Care Chemist',
						ref: 'INV-2131',
						days: 34,
						amount_paise: rupees(67200)
					}
				]
			},
			dispatch: dispatchPeek
		}
	},
	// Go's owner kinds, in Go's order (`todayByKind`, plan.go at int/backlog): waiting for an invoice, overdue to
	// collect, the cheque register's three, late deliveries, an expiring batch, the three approval queues, targets
	today: {
		count: 11,
		items: [
			row(
				1,
				'orders_wait_for_invoice',
				{ name: 'Sai Medicals', ref: 'SO-1047', minutes: 1560, items: 3 },
				{ flag: 'over_24h' }
			),
			row(
				4,
				'overdue_to_collect',
				{ name: 'City Care Chemist', days: 34 },
				{ flag: 'overdue', amount_paise: rupees(180000) }
			),
			row(
				7,
				'cheques_to_deposit',
				{ name: 'Sai Medicals', place: 'HDFC Bank', ref: '004521', items: 3 },
				{ amount_paise: rupees(45000) }
			),
			row(
				8,
				'cheque_notices_due',
				{ name: 'Verma Pharma', ref: '007001', days: 4, items: 1 },
				{ flag: 'overdue' }
			),
			row(
				9,
				'cheques_bounced',
				{ name: 'Verma Pharma', ref: '007001', items: 1 },
				{ amount_paise: rupees(12500) }
			),
			row(
				3,
				'late_deliveries',
				{ name: 'Shivam Pharma', place: 'Latur', days: 2, items: 2 },
				{ flag: 'late' }
			),
			row(
				5,
				'batch_expiring',
				{
					batch: 'PCM-2211',
					product: 'Paracip 500',
					boxes: 1240,
					days: 37,
					at: at('00:00', '2026-12-31')
				},
				{ flag: 'expiring' }
			),
			row(6, 'permission_requests', { name: 'Amit Deshmukh', items: 2 }),
			row(10, 'discount_requests', { name: 'Priya Nair', ref: 'QT-0935', items: 1 }),
			row(11, 'write_off_requests', { name: 'Kavita Joshi', ref: 'INV-2041', items: 1 }),
			row(12, 'targets_to_set', { items: 4 })
		]
	},
	payments_age: {
		to_collect_paise: rupees(620000),
		overdue_paise: rupees(180000),
		buckets: [
			{ id: 'not_due', paise: rupees(290000) },
			{ id: '1-30', paise: rupees(150000) },
			{ id: '31-60', paise: rupees(120000) },
			{ id: '61-90', paise: rupees(40000) },
			{ id: '90+', paise: rupees(20000) }
		],
		customers_over_30: 3
	},
	approvals: {
		count: 2,
		oldest_at: at('18:05', '2026-11-23'),
		items: [
			{ id: uid(601), kind: 'permission', requester_name: 'Amit Deshmukh' },
			{ id: uid(602), kind: 'permission', requester_name: 'Suresh Yadav' }
		]
	},
	top_products: {
		drill: NO_DRILL,
		period: '2026-11',
		items: [
			{ id: uid(701), label: 'Paracip 500', value_paise: rupees(410000), of_paise: null },
			{ id: uid(702), label: 'Azee 250', value_paise: rupees(360000), of_paise: null },
			{ id: uid(703), label: 'Cefoxil 200', value_paise: rupees(300000), of_paise: null },
			{ id: uid(704), label: 'Rabizen-D', value_paise: rupees(260000), of_paise: null },
			{ id: uid(705), label: 'Levocet-M', value_paise: rupees(190000), of_paise: null }
		]
	},
	team_performance: {
		drill: NO_DRILL,
		period: '2026-11',
		items: [
			{
				person_id: uid(801),
				name: 'Priya Nair',
				sold_paise: rupees(690000),
				target_paise: rupees(800000)
			},
			{
				person_id: uid(802),
				name: 'Amit Deshmukh',
				sold_paise: rupees(510000),
				target_paise: rupees(650000)
			},
			{ person_id: uid(803), name: 'Karan Thakur', sold_paise: rupees(420000) },
			{ person_id: uid(804), name: 'Sneha Kulkarni', sold_paise: rupees(220000) }
		]
	},
	sales_target: {
		drill: NO_DRILL,
		period: '2026-11',
		day: 24,
		days: 30,
		sold_paise: rupees(1840000),
		goal_paise: rupees(2400000),
		previous_pace_paise: rupees(1640000),
		series: Array.from({ length: 24 }, (_, i) => rupees(76000 * (i + 1)))
	},
	orders_month: {
		drill: NO_DRILL,
		period: '2026-11',
		total: 87,
		by_state: [
			{ state: 'quotation_approved', count: 18 },
			{ state: 'confirmed', count: 7 },
			{ state: 'packed', count: 11 },
			{ state: 'invoiced', count: 5 },
			{ state: 'complete', count: 46 }
		],
		open: 41,
		waiting_over_24h_for_invoice: 3
	},
	recent_activity: {
		items: [
			{
				id: uid(901),
				kind: 'payment_received',
				at: at('09:58'),
				subject: { name: 'Ravi Pharma', ref: 'INV-2177' },
				amount_paise: rupees(12000)
			}
		]
	}
};

const office: HomeWidgets = {
	workday,
	campus: {
		stations: [
			{ key: 'orders', count: 11, attention: 3, queue: queue(7, 3, 0) },
			{ key: 'stock', count: 7, attention: 2, queue: queue(5, 2, 0) },
			{ key: 'dispatch', count: 5, attention: 2, queue: queue(0, 0, 0) }
		],
		vans: owner.campus!.vans,
		orders_in_today: 23,
		peeks: { dispatch: dispatchPeek }
	},
	today: {
		count: 5,
		items: [
			row(11, 'orders_to_pack', { ref: 'SO-1048', minutes: 120, items: 7 }),
			row(12, 'parcels_need_note', { carrier: 'Speedline', at: at('17:00'), items: 5 }),
			row(13, 'late_deliveries', { place: 'Latur', days: 2, items: 2 }, { flag: 'late' }),
			row(15, 'batches_held', { batch: 'LVM-2296', items: 2 }, { flag: 'held' }),
			row(14, 'orders_wait_for_invoice', { items: 3 }, { flag: 'over_24h' })
		]
	},
	packing_progress: { packed: 9, total: 16, items: [] },
	stock_alerts: {
		items: [
			row(
				21,
				'batch_expiring',
				{ batch: 'PCM-2211', product: 'Paracip 500', boxes: 1240, days: 37 },
				{ flag: 'expiring' }
			),
			row(
				22,
				'batch_expired',
				{ batch: 'PZG-2251', product: 'Painzen Gel', boxes: 96 },
				{ flag: 'expired' }
			)
		]
	},
	on_the_road: {
		items: [
			{
				id: uid(511),
				ref: 'CN-5507',
				name: 'Sanjivani Medicals',
				city: 'Latur',
				late_days: 2,
				eta: '2026-11-22'
			},
			{
				id: uid(512),
				ref: 'CN-5511',
				name: 'Kumar Medical',
				city: 'Nagpur',
				late_days: 0,
				eta: '2026-11-25'
			}
		]
	}
};

const rep: HomeWidgets = {
	workday,
	// Go's rep kinds: the follow-ups to call, and (a team lead's, from the 25th) the targets to set
	today: {
		count: 2,
		items: [
			row(21, 'follow_ups_to_call', {
				name: 'Dr. Mehta Clinic',
				place: 'Aundh',
				at: at('11:30'),
				items: 3
			}),
			row(22, 'targets_to_set', { items: 2 })
		]
	},
	target: {
		drill: NO_DRILL,
		period: '2026-11',
		sold_paise: rupees(510000),
		target_paise: rupees(650000),
		days_left: 6
	},
	next_visit: {
		id: uid(31),
		name: 'Dr. Mehta Clinic',
		area: 'Aundh',
		city: 'Pune',
		at: at('11:30'),
		note: 'Offer the 10+1 scheme on Azee 250 if he commits to 100 boxes a month.',
		lead_id: '6f1d0a52-6a56-4c43-9b56-1b8a54f1c3aa'
	},
	follow_ups: {
		count: 3,
		items: [
			{
				id: uid(41),
				name: 'Dr. Mehta Clinic',
				at: at('11:30'),
				stage: 'interested',
				temperature: 'hot'
			},
			{
				id: uid(42),
				name: 'Sai Medicals',
				at: at('10:00', '2026-11-25'),
				stage: 'negotiation',
				temperature: 'warm'
			}
		]
	},
	my_orders: {
		items: [
			{
				id: uid(51),
				ref: 'SO-1051',
				name: 'Dr. Kulkarni Clinic',
				total_paise: rupees(12900),
				state: 'packed'
			},
			{
				id: uid(52),
				ref: 'SO-1047',
				name: 'Sai Medicals',
				total_paise: rupees(42300),
				state: 'invoiced'
			}
		]
	}
};

const accounts: HomeWidgets = {
	workday,
	payments_age: owner.payments_age,
	// the cheque register at a glance (Go: a counter at zero is still sent; the card leaves it out)
	cheques: {
		to_deposit: { count: 3, paise: rupees(45000) },
		post_dated_7d: { count: 2, paise: rupees(30000) },
		in_clearing: { count: 1, paise: rupees(18000) },
		bounced_open: { count: 1, paise: rupees(12500) }
	},
	collections: {
		drill: NO_DRILL,
		today_paise: rupees(12000),
		week_paise: rupees(461000),
		days: [
			{ date: '2026-11-18', paise: 0 },
			{ date: '2026-11-19', paise: 0 },
			{ date: '2026-11-20', paise: 0 },
			{ date: '2026-11-21', paise: 0 },
			{ date: '2026-11-22', paise: rupees(37000) },
			{ date: '2026-11-23', paise: rupees(410000) },
			{ date: '2026-11-24', paise: rupees(12000) }
		]
	},
	today: {
		count: 2,
		items: [
			row(
				61,
				'invoices_to_raise',
				{ name: 'Sai Medicals', ref: 'SO-1047', items: 11 },
				{ flag: 'over_24h' }
			),
			row(
				62,
				'reminders_to_send',
				{ name: 'Samarth Agencies', days: 68, items: 3 },
				{ flag: 'overdue' }
			)
		]
	},
	invoices_to_raise: {
		count: 11,
		items: [
			{
				id: uid(71),
				ref: 'SO-1047',
				name: 'Sai Medicals',
				place: 'Pune',
				items: 6,
				flag: 'over_24h',
				amount_paise: rupees(42300)
			},
			{
				id: uid(72),
				ref: 'SO-1056',
				name: 'Shivam Pharma',
				place: 'Latur',
				items: 12,
				flag: 'over_24h',
				amount_paise: rupees(96400)
			}
		]
	},
	payment_reminders: {
		count: 3,
		items: [
			{
				id: uid(81),
				ref: 'INV-2041',
				name: 'Samarth Agencies',
				due: '2026-10-02',
				days: 68,
				amount_paise: rupees(60000)
			},
			{
				id: uid(82),
				ref: 'INV-2098',
				name: 'Mahalaxmi Medical',
				due: '2026-10-23',
				days: 47,
				amount_paise: rupees(52800)
			}
		]
	}
};

const WIDGETS: Record<HomeKind, HomeWidgets> = { owner, office, rep, accounts };

/**
 * The Home a caller is sent (`platform` for LeadKart staff, who read platform stats instead of a summary). The e2e
 * sign-in registers the summary of this kind. It is written here, from the two light auth modules, and not taken from
 * the web's `homeVariantOf`: that one reaches the whole auth barrel, which Playwright's TypeScript transform cannot
 * load (class `declare` fields). A unit test pins that the two agree, persona by persona.
 */
export function homeKindFor(caps: Capabilities | null | undefined): HomeKind | 'platform' {
	if (caps?.is_platform) return 'platform';
	if (caps?.tier === 'owner' || caps?.tier === 'admin') return 'owner';
	if (canAny(caps, [P.crmLeadsRead])) return 'rep';
	if (canAny(caps, [P.ordersPaymentsRead, P.ordersInvoicesRead])) return 'accounts';
	return 'office';
}

/**
 * The permissions Go's `GET /v1/home/summary` opens on (leadkart-go internal/home/ports/http.go AddRoutes). The mock
 * models Go's answer to a member who holds none of them: 200 with no widget (RW1-I1 ruling; Home is everyone's
 * landing page). Test infrastructure modelling Go, not a web gate: the web draws whatever Go sends.
 */
const HOME_ROUTE_PERMISSIONS: readonly string[] = [
	P.ordersOrdersReadAll,
	P.ordersOrdersRead,
	P.ordersInvoicesRead,
	P.ordersPaymentsRead,
	P.identityUsersView,
	P.inventoryStockRead,
	P.inventoryCatalogRead,
	P.dispatchRead,
	P.crmLeadsRead,
	P.identityRolesApprove
];

/** The summary Go sends this caller for a Home: the kind's widgets, or none for a member who may see none. */
export function homeSummaryFor(caps: Capabilities | null | undefined, kind: HomeKind): HomeSummary {
	const summary = homeSummary(kind);
	return canAny(caps, HOME_ROUTE_PERMISSIONS) ? summary : { ...summary, widgets: {} };
}

/**
 * The rep's reminders, as the leads gateway reads them (`GET /v1/crm/reminders?responsible=me`, Go's
 * `ListRemindersResponse`, soonest first): not part of the summary, so the rep Home's "My reminders" card reads them
 * itself. One call-back and one visit note on the next visit's lead, both the rep's own.
 */
export const REP_REMINDERS: ListRemindersResponse = {
	items: [
		{
			id: uid(61),
			tenant_id: uid(1),
			lead_id: rep.next_visit!.lead_id,
			assigned_to_membership_id: uid(901),
			type: 'callback',
			state: 'pending',
			due_at: at('15:00'),
			notes: 'Confirm the Azee 250 order',
			created_at: at('09:00', '2026-11-20')
		},
		{
			id: uid(62),
			tenant_id: uid(1),
			lead_id: rep.next_visit!.lead_id,
			assigned_to_membership_id: uid(901),
			type: 'manual',
			state: 'pending',
			due_at: at('11:00', '2026-11-26'),
			notes: 'Send the price list',
			created_at: at('09:00', '2026-11-21')
		}
	],
	has_more: false,
	sort: 'due:asc'
};

/** The summary Go would send for a Home (a widget the role cannot see is simply absent). */
export function homeSummary(
	kind: HomeKind,
	without: ReadonlyArray<keyof HomeWidgets> = []
): HomeSummary {
	const widgets: HomeWidgets = { ...WIDGETS[kind] };
	for (const key of without) delete widgets[key];
	const period = { key: 'this_month' as const, from: '2026-11-01', to: '2026-11-30' };
	return {
		kind,
		as_of: AS_OF,
		company_name: 'Shree Lifecare',
		scope: 'all',
		period,
		addable: [],
		widgets
	};
}

/**
 * How many rows Go sends at most, per list card (leadkart-go internal/home/app/query/compose.go: `HomeListRows` for
 * every list; Today is one row per kind, the office's six at most; the two bar cards keep five). The fit test runs on
 * a summary at these caps, not on the fixture's thinner lists.
 */
export const GO_ROW_CAPS: Readonly<Partial<Record<keyof HomeWidgets, number>>> = {
	today: 6,
	approvals: HOME_LIST_ROWS,
	recent_activity: HOME_LIST_ROWS,
	stock_alerts: HOME_LIST_ROWS,
	follow_ups: HOME_LIST_ROWS,
	my_orders: HOME_LIST_ROWS,
	invoices_to_raise: HOME_LIST_ROWS,
	payment_reminders: HOME_LIST_ROWS,
	on_the_road: HOME_LIST_ROWS,
	top_products: 5,
	team_performance: 5
};

/** The kinds of Today each Home lists, in the order Go shows them (`todayByKind`, leadkart-go plan.go). */
export const GO_TODAY_KINDS: Readonly<Record<HomeKind, readonly string[]>> = {
	owner: [
		'orders_wait_for_invoice',
		'overdue_to_collect',
		'cheques_to_deposit',
		'cheque_notices_due',
		'cheques_bounced',
		'late_deliveries',
		'batch_expiring',
		'permission_requests',
		'discount_requests',
		'write_off_requests',
		'targets_to_set'
	],
	office: [
		'orders_to_pack',
		'parcels_need_note',
		'late_deliveries',
		'batch_expiring',
		'batches_held',
		'orders_wait_for_invoice'
	],
	rep: ['follow_ups_to_call', 'targets_to_set'],
	accounts: ['cheques_to_deposit', 'cheque_notices_due', 'invoices_to_raise', 'reminders_to_send']
};

/**
 * What Go's `GET /purchase/summary` answers a member who reads Purchase (Home's Purchase card): two late orders, a bill
 * held for its rate, receipts to bill.
 */
export const PURCHASE_SUMMARY: PurchaseSummaryDto = {
	orders_awaiting: 9,
	orders_late: 2,
	orders_due_today: 1,
	receipts_to_bill: 4,
	bills_held: 1,
	materials_below_reorder: 0
};

/** Today is one row per kind the Home has: owner 11, office 6, rep 2, accounts 4. */
export const GO_TODAY_ROWS: Readonly<Record<HomeKind, number>> = {
	owner: GO_TODAY_KINDS.owner.length,
	office: GO_TODAY_KINDS.office.length,
	rep: GO_TODAY_KINDS.rep.length,
	accounts: GO_TODAY_KINDS.accounts.length
};

/** The summary of a Home with every list card at Go's cap: the fixture's rows, repeated under new ids. */
export function homeSummaryAtCaps(kind: HomeKind): HomeSummary {
	const base = homeSummary(kind);
	const widgets: Record<string, unknown> = { ...base.widgets };
	for (const [key, listCap] of Object.entries(GO_ROW_CAPS)) {
		const cap = key === 'today' ? GO_TODAY_ROWS[kind] : listCap;
		const widget = widgets[key] as { items?: Array<Record<string, unknown>> } | undefined;
		const items = widget?.items;
		if (!items || items.length === 0 || cap === undefined) continue;
		widgets[key] = {
			...widget,
			items: Array.from({ length: cap }, (_, i) => {
				const row = items[i % items.length]!;
				if (i < items.length) return row;
				const id = uid(9000 + i);
				return 'person_id' in row ? { ...row, person_id: id } : { ...row, id };
			})
		};
	}
	return { ...base, widgets: widgets as HomeWidgets };
}
