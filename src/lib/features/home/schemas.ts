/**
 * The Home summary as the Home screens read it. DRAFT CONTRACT: Go has no `GET /v1/home/summary` yet, so the
 * shapes below are the request filed in `contract-requests.md` (A-1), written as local Zod schemas. When Go ships
 * it, the controller re-pins the generated types and these schemas are replaced by the generated ones.
 *
 * Rules the shapes follow (so the swap is a rename, not a redesign): money is integer paise, instants are RFC 3339,
 * a widget the caller may not see is ABSENT (never null), and no sentence comes from Go: every line is worded here
 * from the structured fields.
 */
import { z } from 'zod';

// TODO(go-contract: A-1)
const HOME_KINDS = ['owner', 'office', 'rep', 'accounts'] as const;
export type HomeKind = (typeof HOME_KINDS)[number];

const paise = z.number().int();
const instant = z.string();

/** What a row is about; every key is optional and the view-model words the line from the keys the `kind` uses. */
const subject = z.object({
	name: z.string().optional(),
	ref: z.string().optional(),
	place: z.string().optional(),
	at: instant.optional(),
	minutes: z.number().int().optional(),
	days: z.number().int().optional(),
	product: z.string().optional(),
	batch: z.string().optional(),
	boxes: z.number().int().optional(),
	carrier: z.string().optional(),
	items: z.number().int().optional(),
	stage: z.string().optional()
});
export type Subject = z.output<typeof subject>;

const FLAGS = ['overdue', 'expiring', 'expired', 'late', 'over_24h', 'held', 'low'] as const;
export type RowFlag = (typeof FLAGS)[number];

const row = z.object({
	id: z.string(),
	kind: z.string(),
	flag: z.enum(FLAGS).nullish(),
	subject,
	amount_paise: paise.nullish()
});
export type Row = z.output<typeof row>;

const bar = z.object({
	id: z.string(),
	label: z.string(),
	value_paise: paise,
	of_paise: paise.nullish()
});

const STATION_KEYS = ['leads', 'orders', 'stock', 'dispatch', 'team', 'payments'] as const;
export type StationKey = (typeof STATION_KEYS)[number];

const queue = z.object({
	waiting: z.number().int(),
	over_24h: z.number().int(),
	late: z.number().int()
});
const station = z.object({
	key: z.enum(STATION_KEYS),
	count: z.number().int(),
	attention: z.number().int(),
	amount_paise: paise.optional(),
	queue
});
export type Station = z.output<typeof station>;

const peekRow = z.object({
	id: z.string(),
	name: z.string(),
	ref: z.string().optional(),
	place: z.string().optional(),
	days: z.number().int().optional(),
	items: z.number().int().optional(),
	amount_paise: paise.optional()
});
const peeks = z.object({
	payments: z
		.object({
			amount_paise: paise,
			overdue_paise: paise,
			overdue_customers: z.number().int(),
			came_in_today_paise: paise,
			rows: z.array(peekRow)
		})
		.optional(),
	dispatch: z
		.object({
			to_send: z.number().int(),
			late: z.number().int(),
			pickup_at: instant.optional(),
			carrier: z.string().optional(),
			rows: z.array(peekRow)
		})
		.optional()
});

const campus = z.object({
	stations: z.array(station),
	vans: z.array(z.object({ id: z.string(), city: z.string(), late_days: z.number().int() })),
	orders_in_today: z.number().int().optional(),
	peeks
});
export type Campus = z.output<typeof campus>;

const widgets = z.object({
	campus: campus.optional(),
	today: z.object({ count: z.number().int(), items: z.array(row) }).optional(),
	sales_target: z
		.object({
			period: z.string(),
			day: z.number().int(),
			days: z.number().int(),
			sold_paise: paise,
			goal_paise: paise,
			previous_pace_paise: paise,
			series: z.array(z.object({ day: z.number().int(), paise }))
		})
		.optional(),
	payments_age: z
		.object({
			to_collect_paise: paise,
			overdue_paise: paise,
			buckets: z.array(z.object({ id: z.string(), paise })),
			customers_over_30: z.number().int()
		})
		.optional(),
	approvals: z
		.object({
			count: z.number().int(),
			oldest_at: instant.optional(),
			items: z.array(
				z.object({
					id: z.string(),
					kind: z.enum(['discount_override', 'write_off', 'permission']),
					requester_name: z.string(),
					ref: z.string().optional(),
					detail_pct: z.number().optional(),
					limit_pct: z.number().optional()
				})
			)
		})
		.optional(),
	top_products: z.object({ period: z.string(), items: z.array(bar) }).optional(),
	team_performance: z
		.object({
			period: z.string(),
			items: z.array(
				z.object({
					person_id: z.string(),
					name: z.string(),
					sold_paise: paise,
					target_paise: paise
				})
			)
		})
		.optional(),
	orders_month: z
		.object({
			period: z.string(),
			total: z.number().int(),
			by_state: z.array(z.object({ state: z.string(), count: z.number().int() })),
			open: z.number().int(),
			waiting_over_24h_for_invoice: z.number().int()
		})
		.optional(),
	recent_activity: z
		.object({
			items: z.array(
				z.object({
					id: z.string(),
					kind: z.string(),
					at: instant,
					subject,
					amount_paise: paise.nullish()
				})
			)
		})
		.optional(),
	packing_progress: z
		.object({
			packed: z.number().int(),
			total: z.number().int(),
			items: z.array(
				z.object({
					id: z.string(),
					name: z.string(),
					ref: z.string(),
					packed: z.number().int(),
					of: z.number().int()
				})
			)
		})
		.optional(),
	stock_alerts: z.object({ items: z.array(row) }).optional(),
	on_the_road: z
		.object({
			items: z.array(
				z.object({
					id: z.string(),
					name: z.string(),
					city: z.string(),
					late_days: z.number().int(),
					eta: z.string().optional()
				})
			)
		})
		.optional(),
	route: z
		.object({
			stops: z.array(
				z.object({
					id: z.string(),
					name: z.string(),
					area: z.string(),
					city: z.string().optional(),
					at: instant,
					state: z.enum(['done', 'next', 'todo']),
					lat: z.number().optional(),
					lng: z.number().optional()
				})
			),
			leads_nearby: z.array(z.object({ id: z.string(), name: z.string(), area: z.string() }))
		})
		.optional(),
	next_visit: z
		.object({
			id: z.string(),
			name: z.string(),
			area: z.string(),
			city: z.string().optional(),
			at: instant,
			note: z.string().optional(),
			lead_id: z.string()
		})
		.optional(),
	follow_ups: z
		.object({
			count: z.number().int(),
			items: z.array(
				z.object({
					id: z.string(),
					name: z.string(),
					at: instant,
					stage: z.string(),
					temperature: z.enum(['hot', 'warm', 'cold'])
				})
			)
		})
		.optional(),
	target: z
		.object({
			period: z.string(),
			sold_paise: paise,
			target_paise: paise,
			days_left: z.number().int()
		})
		.optional(),
	my_orders: z
		.object({
			items: z.array(
				z.object({
					id: z.string(),
					ref: z.string(),
					name: z.string(),
					total_paise: paise,
					state: z.string()
				})
			)
		})
		.optional(),
	collections: z
		.object({
			today_paise: paise,
			week_paise: paise,
			days: z.array(z.object({ date: z.string(), paise }))
		})
		.optional(),
	invoices_to_raise: z
		.object({
			count: z.number().int(),
			items: z.array(
				z.object({
					id: z.string(),
					ref: z.string(),
					name: z.string(),
					place: z.string().optional(),
					items: z.number().int(),
					flag: z.literal('over_24h').nullish(),
					amount_paise: paise
				})
			)
		})
		.optional(),
	payment_reminders: z
		.object({
			count: z.number().int(),
			items: z.array(
				z.object({
					id: z.string(),
					ref: z.string(),
					name: z.string(),
					due: z.string(),
					days: z.number().int(),
					amount_paise: paise
				})
			)
		})
		.optional()
});
export type HomeWidgets = z.output<typeof widgets>;
export type WidgetKey = keyof HomeWidgets;

export const homeSummarySchema = z.object({
	kind: z.enum(HOME_KINDS),
	as_of: instant,
	company_name: z.string(),
	scope: z.enum(['own', 'team', 'all']),
	widgets
});
export type HomeSummary = z.output<typeof homeSummarySchema>;
