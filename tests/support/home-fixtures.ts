/**
 * Realistic Home summaries for the four role Homes (Indian pharma PCD: a company in Pune selling to chemists,
 * clinics and distributors, INR in paise, Go's order states), typed from the draft contract (`schemas.ts`, request A-1).
 * ONE source for the unit tests and the e2e mock server, so a field added to the contract is added here once.
 * The date is the reference's: Tuesday 24 November 2026, 10:42 IST.
 */
import { canAny, type Capabilities } from '../../src/lib/features/auth/capabilities.ts';
import { P } from '../../src/lib/features/auth/permissions.ts';
import type { HomeKind, HomeSummary, HomeWidgets } from '../../src/lib/features/home/schemas.ts';

const rupees = (n: number): number => n * 100;
/**
 * An instant that reads as `time` on `day` in the machine's own zone, so what a screen prints ("11:30") is the same
 * wherever the test runs (a UTC runner and an IST laptop agree on the text, not on the offset).
 */
const at = (time: string, day = '2026-11-24'): string => {
	const [y, m, d] = day.split('-').map(Number) as [number, number, number];
	const [h, min] = time.split(':').map(Number) as [number, number];
	return new Date(y, m - 1, d, h, min).toISOString();
};
const AS_OF = at('10:42');

const owner: HomeWidgets = {
	campus: {
		stations: [
			{
				key: 'leads',
				count: 12,
				attention: 0,
				queue: { waiting: 11, over_24h: 3, late: 0 }
			},
			{
				key: 'orders',
				count: 11,
				attention: 3,
				queue: { waiting: 7, over_24h: 3, late: 0 }
			},
			{
				key: 'stock',
				count: 7,
				attention: 2,
				queue: { waiting: 5, over_24h: 2, late: 0 }
			},
			{
				key: 'dispatch',
				count: 5,
				attention: 2,
				queue: { waiting: 0, over_24h: 0, late: 0 }
			},
			{ key: 'team', count: 2, attention: 0, queue: { waiting: 0, over_24h: 0, late: 0 } },
			{
				key: 'payments',
				count: 3,
				attention: 3,
				amount_paise: rupees(620000),
				queue: { waiting: 7, over_24h: 0, late: 3 }
			}
		],
		vans: [
			{ id: 'CN-5507', city: 'Latur', late_days: 2 },
			{ id: 'CN-5511', city: 'Nagpur', late_days: 0 },
			{ id: 'CN-5505', city: 'Kolhapur', late_days: 1 },
			{ id: 'CN-5510', city: 'Solapur', late_days: 0 }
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
						id: 'INV-2041',
						name: 'Samarth Agencies',
						ref: 'INV-2041',
						days: 68,
						amount_paise: rupees(60000)
					},
					{
						id: 'INV-2098',
						name: 'Mahalaxmi Medical',
						ref: 'INV-2098',
						days: 47,
						amount_paise: rupees(52800)
					},
					{
						id: 'INV-2131',
						name: 'City Care Chemist',
						ref: 'INV-2131',
						days: 34,
						amount_paise: rupees(67200)
					}
				]
			},
			dispatch: {
				to_send: 5,
				late: 2,
				pickup_at: at('17:00'),
				carrier: 'Speedline Cargo',
				rows: [
					{ id: 'SO-1040', name: 'Mahalaxmi Medical', ref: 'SO-1040', place: 'Sangli', items: 3 },
					{ id: 'SO-1039', name: 'Shivam Pharma', ref: 'SO-1039', place: 'Latur', items: 6 }
				]
			}
		}
	},
	today: {
		count: 6,
		items: [
			{
				id: 't1',
				kind: 'follow_ups_to_call',
				subject: { name: 'Dr. Mehta', place: 'Pune', at: at('11:30'), items: 12 }
			},
			{
				id: 't2',
				kind: 'orders_to_pack',
				subject: { ref: 'SO-1048', minutes: 120, items: 7 }
			},
			{
				id: 't3',
				kind: 'parcels_need_note',
				subject: { carrier: 'Speedline', at: at('17:00'), items: 5 }
			},
			{
				id: 't4',
				kind: 'overdue_to_collect',
				flag: 'overdue',
				amount_paise: rupees(180000),
				subject: { name: 'City Care Chemist', days: 34 }
			},
			{
				id: 't5',
				kind: 'batch_expiring',
				flag: 'expiring',
				subject: {
					batch: 'PCM-2211',
					product: 'Paracip 500',
					boxes: 1240,
					days: 37,
					at: '2026-12-31'
				}
			},
			{
				id: 't6',
				kind: 'permission_requests',
				subject: { name: 'Amit Deshmukh', items: 2 }
			}
		]
	},
	sales_target: {
		period: '2026-11',
		day: 24,
		days: 30,
		sold_paise: rupees(1840000),
		goal_paise: rupees(2400000),
		previous_pace_paise: rupees(1643000),
		series: [
			{ day: 1, paise: rupees(40000) },
			{ day: 8, paise: rupees(520000) },
			{ day: 15, paise: rupees(1100000) },
			{ day: 22, paise: rupees(1650000) },
			{ day: 24, paise: rupees(1840000) }
		]
	},
	payments_age: {
		to_collect_paise: rupees(620000),
		overdue_paise: rupees(180000),
		buckets: [
			{ id: '0-15', paise: rupees(290000) },
			{ id: '16-30', paise: rupees(150000) },
			{ id: '31-60', paise: rupees(120000) },
			{ id: '60+', paise: rupees(60000) }
		],
		customers_over_30: 3
	},
	approvals: {
		count: 2,
		oldest_at: at('18:05', '2026-11-23'),
		items: [
			{
				id: 'a1',
				kind: 'discount_override',
				requester_name: 'Amit Deshmukh',
				ref: 'QT-0935',
				detail_pct: 8,
				limit_pct: 5
			},
			{ id: 'a2', kind: 'write_off', requester_name: 'Suresh Yadav', ref: 'PZG-2251' }
		]
	},
	top_products: {
		period: '2026-11',
		items: [
			{ id: 'p1', label: 'Paracip 500', value_paise: rupees(410000) },
			{ id: 'p2', label: 'Azee 250', value_paise: rupees(360000) },
			{ id: 'p3', label: 'Cefoxil 200', value_paise: rupees(300000) },
			{ id: 'p4', label: 'Rabizen-D', value_paise: rupees(260000) },
			{ id: 'p5', label: 'Levocet-M', value_paise: rupees(190000) }
		]
	},
	team_performance: {
		period: '2026-11',
		items: [
			{
				person_id: 'u1',
				name: 'Priya Nair',
				sold_paise: rupees(690000),
				target_paise: rupees(800000)
			},
			{
				person_id: 'u2',
				name: 'Amit Deshmukh',
				sold_paise: rupees(510000),
				target_paise: rupees(650000)
			},
			{
				person_id: 'u3',
				name: 'Karan Thakur',
				sold_paise: rupees(420000),
				target_paise: rupees(550000)
			},
			{
				person_id: 'u4',
				name: 'Sneha Kulkarni',
				sold_paise: rupees(220000),
				target_paise: rupees(400000)
			}
		]
	},
	orders_month: {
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
				id: 'r1',
				kind: 'payment_received',
				at: at('09:58'),
				subject: { name: 'Ravi Pharma', ref: 'INV-2177' },
				amount_paise: rupees(12000)
			},
			{
				id: 'r2',
				kind: 'discount_requested',
				at: at('09:42'),
				subject: { name: 'Amit Deshmukh', ref: 'QT-0935' }
			}
		]
	}
};

const office: HomeWidgets = {
	campus: {
		stations: [
			{ key: 'orders', count: 11, attention: 3, queue: { waiting: 7, over_24h: 3, late: 0 } },
			{ key: 'stock', count: 7, attention: 2, queue: { waiting: 5, over_24h: 2, late: 0 } },
			{ key: 'dispatch', count: 5, attention: 2, queue: { waiting: 0, over_24h: 0, late: 0 } }
		],
		vans: owner.campus!.vans,
		orders_in_today: 23,
		peeks: { dispatch: owner.campus!.peeks.dispatch }
	},
	today: {
		count: 5,
		items: [
			{ id: 'o1', kind: 'orders_to_pack', subject: { ref: 'SO-1048', minutes: 120, items: 7 } },
			{
				id: 'o2',
				kind: 'parcels_need_note',
				subject: { carrier: 'Speedline', at: at('17:00'), items: 5 }
			},
			{
				id: 'o3',
				kind: 'late_deliveries',
				flag: 'late',
				subject: { place: 'Latur', days: 2, items: 2 }
			},
			{
				id: 'o4',
				kind: 'orders_wait_for_invoice',
				flag: 'over_24h',
				subject: { items: 3 }
			},
			{
				id: 'o5',
				kind: 'batches_held',
				flag: 'held',
				subject: { batch: 'LVM-2296', items: 2 }
			}
		]
	},
	packing_progress: {
		packed: 9,
		total: 16,
		items: [
			{ id: 'SO-1048', name: 'Ravi Pharma', ref: 'SO-1048', packed: 9, of: 14 },
			{ id: 'SO-1049', name: 'Wellness Chemist', ref: 'SO-1049', packed: 0, of: 6 },
			{ id: 'SO-1050', name: 'Arogya Medical Stores', ref: 'SO-1050', packed: 0, of: 18 },
			{ id: 'SO-1051', name: 'Dr. Kulkarni Clinic', ref: 'SO-1051', packed: 3, of: 4 }
		]
	},
	stock_alerts: {
		items: [
			{
				id: 's1',
				kind: 'batch_expiring',
				flag: 'expiring',
				subject: { batch: 'PCM-2211', product: 'Paracip 500', boxes: 1240, days: 37 }
			},
			{
				id: 's2',
				kind: 'batch_expired',
				flag: 'expired',
				subject: { batch: 'PZG-2251', product: 'Painzen Gel', boxes: 96 }
			},
			{
				id: 's3',
				kind: 'low_stock',
				flag: 'low',
				subject: { product: 'Levocet-M', boxes: 1150, items: 1200 }
			}
		]
	},
	on_the_road: {
		items: [
			{
				id: 'CN-5507',
				name: 'Sanjivani Medicals',
				city: 'Latur',
				late_days: 2,
				eta: '2026-11-22'
			},
			{ id: 'CN-5511', name: 'Kumar Medical', city: 'Nagpur', late_days: 0, eta: '2026-11-25' },
			{ id: 'CN-5505', name: 'Laxmi Agencies', city: 'Kolhapur', late_days: 1, eta: '2026-11-23' }
		]
	}
};

const rep: HomeWidgets = {
	route: {
		stops: [
			{
				id: 'v1',
				name: 'Sai Medicals',
				area: 'Kothrud',
				city: 'Pune',
				at: at('09:30'),
				state: 'done'
			},
			{
				id: 'v2',
				name: 'Lifeline Medicos',
				area: 'Kothrud',
				city: 'Pune',
				at: at('10:15'),
				state: 'done'
			},
			{
				id: 'v3',
				name: 'Dr. Mehta Clinic',
				area: 'Aundh',
				city: 'Pune',
				at: at('11:30'),
				state: 'next'
			},
			{
				id: 'v4',
				name: 'Om Sai Agencies',
				area: 'Shivajinagar',
				city: 'Pune',
				at: at('13:30'),
				state: 'todo'
			},
			{
				id: 'v5',
				name: 'Anand Medico',
				area: 'Hadapsar',
				city: 'Pune',
				at: at('15:30'),
				state: 'todo'
			}
		],
		leads_nearby: [
			{ id: 'l1', name: 'Dr. Kulkarni Clinic', area: 'Baner' },
			{ id: 'l2', name: 'Jai Hind Chemist', area: 'Aundh' }
		]
	},
	next_visit: {
		id: 'v3',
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
				id: 'f1',
				name: 'Dr. Mehta Clinic',
				at: at('11:30'),
				stage: 'interested',
				temperature: 'hot'
			},
			{
				id: 'f2',
				name: 'Sai Medicals',
				at: at('10:00', '2026-11-25'),
				stage: 'negotiation',
				temperature: 'warm'
			},
			{
				id: 'f3',
				name: 'Dr. Kulkarni Clinic',
				at: at('16:00', '2026-11-26'),
				stage: 'contacted',
				temperature: 'cold'
			}
		]
	},
	target: {
		period: '2026-11',
		sold_paise: rupees(510000),
		target_paise: rupees(650000),
		days_left: 6
	},
	my_orders: {
		items: [
			{
				id: 'm1',
				ref: 'SO-1051',
				name: 'Dr. Kulkarni Clinic',
				total_paise: rupees(12900),
				state: 'packed'
			},
			{
				id: 'm2',
				ref: 'SO-1047',
				name: 'Sai Medicals',
				total_paise: rupees(42300),
				state: 'invoiced'
			},
			{
				id: 'm3',
				ref: 'SO-1045',
				name: 'Dr. Mehta Clinic',
				total_paise: rupees(18650),
				state: 'quotation_approved'
			},
			{
				id: 'm4',
				ref: 'SO-1041',
				name: 'Lifeline Medicos',
				total_paise: rupees(36900),
				state: 'complete'
			}
		]
	}
};

const accounts: HomeWidgets = {
	payments_age: owner.payments_age,
	collections: {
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
		count: 3,
		items: [
			{
				id: 'c1',
				kind: 'invoices_to_raise',
				flag: 'over_24h',
				subject: { name: 'Sai Medicals', ref: 'SO-1047', items: 11 }
			},
			{
				id: 'c2',
				kind: 'reminders_to_send',
				flag: 'overdue',
				subject: { name: 'Samarth Agencies', days: 68, items: 3 }
			},
			{
				id: 'c3',
				kind: 'cheques_to_deposit',
				subject: { name: 'Lifeline Medicos', items: 1 },
				amount_paise: rupees(36900)
			}
		]
	},
	invoices_to_raise: {
		count: 11,
		items: [
			{
				id: 'i1',
				ref: 'SO-1047',
				name: 'Sai Medicals',
				place: 'Pune',
				items: 6,
				flag: 'over_24h',
				amount_paise: rupees(42300)
			},
			{
				id: 'i2',
				ref: 'SO-1056',
				name: 'Shivam Pharma',
				place: 'Latur',
				items: 12,
				flag: 'over_24h',
				amount_paise: rupees(96400)
			},
			{
				id: 'i3',
				ref: 'SO-1057',
				name: 'Jai Hind Chemist',
				place: 'Akola',
				items: 4,
				amount_paise: rupees(21800)
			}
		]
	},
	payment_reminders: {
		count: 3,
		items: [
			{
				id: 'q1',
				ref: 'INV-2041',
				name: 'Samarth Agencies',
				due: '2026-10-02',
				days: 68,
				amount_paise: rupees(60000)
			},
			{
				id: 'q2',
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

/** The summary Go would send for a Home (a widget the role cannot see is simply absent). */
export function homeSummary(
	kind: HomeKind,
	without: ReadonlyArray<keyof HomeWidgets> = []
): HomeSummary {
	const widgets: HomeWidgets = { ...WIDGETS[kind] };
	for (const key of without) delete widgets[key];
	return { kind, as_of: AS_OF, company_name: 'Shree Lifecare', scope: 'all', widgets };
}
