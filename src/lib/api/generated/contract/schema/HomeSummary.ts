/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `HomeSummary` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { HomeChequeTotal } from './HomeChequeTotal';
import { HomeDrill } from './HomeDrill';
import { HomeLayout } from './HomeLayout';
import { HomeMemberFigure } from './HomeMemberFigure';
import { HomePeekRow } from './HomePeekRow';
import { HomePlace } from './HomePlace';
import { HomeRow } from './HomeRow';
import { HomeSubject } from './HomeSubject';

export const HomeSummary = /*#__PURE__*/ z
	.object({
		kind: /*#__PURE__*/ z.enum(['owner', 'office', 'rep', 'accounts']),
		as_of: /*#__PURE__*/ z.string().datetime({ offset: true }),
		company_name: /*#__PURE__*/ z.string(),
		scope: /*#__PURE__*/ z.enum(['own', 'team', 'all']),
		period: /*#__PURE__*/ z
			.object({
				key: /*#__PURE__*/ z.enum(['this_month', 'last_month', 'this_quarter', 'this_fy']),
				from: /*#__PURE__*/ z.string(),
				to: /*#__PURE__*/ z.string()
			})
			.partial()
			.passthrough(),
		addable: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()),
		layout: /*#__PURE__*/ HomeLayout.optional(),
		widgets: /*#__PURE__*/ z
			.object({
				orders_month: /*#__PURE__*/ z
					.object({
						drill: /*#__PURE__*/ HomeDrill.optional(),
						period: /*#__PURE__*/ z.string(),
						total: /*#__PURE__*/ z.number().int(),
						by_state: /*#__PURE__*/ z.array(
							/*#__PURE__*/ z
								.object({
									state: /*#__PURE__*/ z.string(),
									count: /*#__PURE__*/ z.number().int().gte(1)
								})
								.passthrough()
						),
						open: /*#__PURE__*/ z.number().int(),
						waiting_over_24h_for_invoice: /*#__PURE__*/ z.number().int()
					})
					.passthrough(),
				my_orders: /*#__PURE__*/ z
					.object({
						items: /*#__PURE__*/ z
							.array(
								/*#__PURE__*/ z
									.object({
										id: /*#__PURE__*/ z.string().uuid(),
										ref: /*#__PURE__*/ z.string(),
										name: /*#__PURE__*/ z.string(),
										total_paise: /*#__PURE__*/ z.number().int(),
										state: /*#__PURE__*/ z.string()
									})
									.passthrough()
							)
							.max(2)
					})
					.passthrough(),
				invoices_to_raise: /*#__PURE__*/ z
					.object({
						count: /*#__PURE__*/ z.number().int(),
						items: /*#__PURE__*/ z
							.array(
								/*#__PURE__*/ z
									.object({
										id: /*#__PURE__*/ z.string().uuid(),
										ref: /*#__PURE__*/ z.string(),
										name: /*#__PURE__*/ z.string(),
										place: /*#__PURE__*/ z.string(),
										items: /*#__PURE__*/ z.number().int(),
										flag: /*#__PURE__*/ z.union([
											/*#__PURE__*/ z.literal('over_24h'),
											/*#__PURE__*/ z.null()
										]),
										amount_paise: /*#__PURE__*/ z.number().int()
									})
									.passthrough()
							)
							.max(2)
					})
					.passthrough(),
				campus: /*#__PURE__*/ z
					.object({
						stations: /*#__PURE__*/ z.array(
							/*#__PURE__*/ z
								.object({
									key: /*#__PURE__*/ z.enum([
										'leads',
										'orders',
										'stock',
										'dispatch',
										'team',
										'payments'
									]),
									count: /*#__PURE__*/ z.number().int(),
									attention: /*#__PURE__*/ z.number().int(),
									amount_paise: /*#__PURE__*/ z.number().int().optional(),
									queue: /*#__PURE__*/ z
										.object({
											waiting: /*#__PURE__*/ z.number().int(),
											over_24h: /*#__PURE__*/ z.number().int(),
											late: /*#__PURE__*/ z.number().int()
										})
										.passthrough()
								})
								.passthrough()
						),
						vans: /*#__PURE__*/ z
							.array(
								/*#__PURE__*/ z
									.object({
										id: /*#__PURE__*/ z.string().uuid(),
										ref: /*#__PURE__*/ z.string().optional(),
										city: /*#__PURE__*/ z.string(),
										late_days: /*#__PURE__*/ z.number().int()
									})
									.passthrough()
							)
							.max(8)
							.optional(),
						orders_in_today: /*#__PURE__*/ z.number().int().optional(),
						peeks: /*#__PURE__*/ z
							.object({
								payments: /*#__PURE__*/ z
									.object({
										amount_paise: /*#__PURE__*/ z.number().int(),
										overdue_paise: /*#__PURE__*/ z.number().int(),
										overdue_customers: /*#__PURE__*/ z.number().int(),
										came_in_today_paise: /*#__PURE__*/ z.number().int(),
										rows: /*#__PURE__*/ z.array(HomePeekRow).max(3)
									})
									.passthrough(),
								dispatch: /*#__PURE__*/ z
									.object({
										to_send: /*#__PURE__*/ z.number().int(),
										late: /*#__PURE__*/ z.number().int(),
										rows: /*#__PURE__*/ z.array(HomePeekRow).max(3)
									})
									.passthrough()
							})
							.partial()
							.passthrough()
							.optional()
					})
					.passthrough(),
				workday: /*#__PURE__*/ z
					.object({
						state: /*#__PURE__*/ z.string(),
						started_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
						ended_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
						worked_minutes: /*#__PURE__*/ z.number().int(),
						late: /*#__PURE__*/ z.boolean(),
						report_state: /*#__PURE__*/ z.string().optional(),
						report_mode: /*#__PURE__*/ z.enum(['off', 'optional', 'required'])
					})
					.passthrough(),
				today: /*#__PURE__*/ z
					.object({ items: /*#__PURE__*/ z.array(HomeRow), count: /*#__PURE__*/ z.number().int() })
					.passthrough(),
				payments_age: /*#__PURE__*/ z
					.object({
						to_collect_paise: /*#__PURE__*/ z.number().int(),
						overdue_paise: /*#__PURE__*/ z.number().int(),
						buckets: /*#__PURE__*/ z.array(
							/*#__PURE__*/ z
								.object({
									id: /*#__PURE__*/ z.enum(['not_due', '1-30', '31-60', '61-90', '90+']),
									paise: /*#__PURE__*/ z.number().int()
								})
								.passthrough()
						),
						customers_over_30: /*#__PURE__*/ z.number().int()
					})
					.passthrough(),
				approvals: /*#__PURE__*/ z
					.object({
						count: /*#__PURE__*/ z.number().int(),
						count_capped: /*#__PURE__*/ z.boolean().optional(),
						oldest_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
						items: /*#__PURE__*/ z
							.array(
								/*#__PURE__*/ z
									.object({
										id: /*#__PURE__*/ z.string().uuid(),
										kind: /*#__PURE__*/ z.enum([
											'permission',
											'discount_override',
											'write_off',
											'email_change'
										]),
										requester_name: /*#__PURE__*/ z.string(),
										ref: /*#__PURE__*/ z.string().optional(),
										detail_pct: /*#__PURE__*/ z.number().optional(),
										limit_pct: /*#__PURE__*/ z.number().optional(),
										amount_paise: /*#__PURE__*/ z.number().int().optional()
									})
									.passthrough()
							)
							.max(2)
					})
					.passthrough(),
				top_products: /*#__PURE__*/ z
					.object({
						drill: /*#__PURE__*/ HomeDrill.optional(),
						period: /*#__PURE__*/ z.string(),
						items: /*#__PURE__*/ z
							.array(
								/*#__PURE__*/ z
									.object({
										id: /*#__PURE__*/ z.string().uuid(),
										label: /*#__PURE__*/ z.string(),
										value_paise: /*#__PURE__*/ z.number().int(),
										of_paise: /*#__PURE__*/ z.union([
											/*#__PURE__*/ z.number(),
											/*#__PURE__*/ z.null()
										])
									})
									.passthrough()
							)
							.max(5)
					})
					.passthrough(),
				team_performance: /*#__PURE__*/ z
					.object({
						drill: /*#__PURE__*/ HomeDrill.optional(),
						period: /*#__PURE__*/ z.string(),
						items: /*#__PURE__*/ z
							.array(
								/*#__PURE__*/ z
									.object({
										person_id: /*#__PURE__*/ z.string().uuid(),
										name: /*#__PURE__*/ z.string(),
										sold_paise: /*#__PURE__*/ z.number().int(),
										target_paise: /*#__PURE__*/ z.number().int().optional()
									})
									.passthrough()
							)
							.max(5)
					})
					.passthrough(),
				sales_target: /*#__PURE__*/ z
					.object({
						drill: /*#__PURE__*/ HomeDrill.optional(),
						period: /*#__PURE__*/ z.string(),
						day: /*#__PURE__*/ z.number().int(),
						days: /*#__PURE__*/ z.number().int(),
						sold_paise: /*#__PURE__*/ z.number().int(),
						goal_paise: /*#__PURE__*/ z.number().int().optional(),
						previous_pace_paise: /*#__PURE__*/ z.number().int(),
						series: /*#__PURE__*/ z.array(/*#__PURE__*/ z.number().int())
					})
					.passthrough(),
				target: /*#__PURE__*/ z
					.object({
						drill: /*#__PURE__*/ HomeDrill.optional(),
						period: /*#__PURE__*/ z.string(),
						sold_paise: /*#__PURE__*/ z.number().int(),
						target_paise: /*#__PURE__*/ z.number().int(),
						days_left: /*#__PURE__*/ z.number().int()
					})
					.passthrough(),
				team_follow_ups: /*#__PURE__*/ z
					.object({
						total: /*#__PURE__*/ z.number().int(),
						members: /*#__PURE__*/ z.array(HomeMemberFigure),
						drill: HomeDrill
					})
					.partial()
					.passthrough(),
				lead_load: /*#__PURE__*/ z
					.object({
						total: /*#__PURE__*/ z.number().int(),
						members: /*#__PURE__*/ z.array(HomeMemberFigure),
						drill: HomeDrill
					})
					.partial()
					.passthrough(),
				lead_pool: /*#__PURE__*/ z
					.object({
						count: /*#__PURE__*/ z.number().int(),
						new_today: /*#__PURE__*/ z.number().int(),
						oldest_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
						drill: HomeDrill
					})
					.partial()
					.passthrough(),
				hot_not_called: /*#__PURE__*/ z
					.object({
						count: /*#__PURE__*/ z.number().int(),
						items: /*#__PURE__*/ z.array(
							/*#__PURE__*/ z
								.object({
									id: /*#__PURE__*/ z.string(),
									name: /*#__PURE__*/ z.string(),
									city: /*#__PURE__*/ z.string(),
									stage: /*#__PURE__*/ z.string(),
									last_contacted_at: /*#__PURE__*/ z.string().datetime({ offset: true })
								})
								.partial()
								.passthrough()
						),
						drill: HomeDrill
					})
					.partial()
					.passthrough(),
				pipeline: /*#__PURE__*/ z
					.object({
						open: /*#__PURE__*/ z.array(
							/*#__PURE__*/ z
								.object({
									stage: /*#__PURE__*/ z.string(),
									count: /*#__PURE__*/ z.number().int(),
									drill: HomeDrill
								})
								.partial()
								.passthrough()
						),
						converted: /*#__PURE__*/ z
							.object({ count: /*#__PURE__*/ z.number().int(), drill: HomeDrill })
							.partial()
							.passthrough(),
						lost: /*#__PURE__*/ z.number().int()
					})
					.partial()
					.passthrough(),
				leaderboard: /*#__PURE__*/ z
					.object({
						metric: /*#__PURE__*/ z.string(),
						entries: /*#__PURE__*/ z.array(HomePlace),
						me: HomePlace,
						of: /*#__PURE__*/ z.number().int(),
						drill: HomeDrill
					})
					.partial()
					.passthrough(),
				team_activity: /*#__PURE__*/ z
					.object({
						members: /*#__PURE__*/ z.array(
							/*#__PURE__*/ z
								.object({
									person_id: /*#__PURE__*/ z.string(),
									name: /*#__PURE__*/ z.string(),
									calls: /*#__PURE__*/ z.number().int(),
									connected: /*#__PURE__*/ z.number().int(),
									drill: HomeDrill
								})
								.partial()
								.passthrough()
						),
						drill: HomeDrill
					})
					.partial()
					.passthrough(),
				recent_activity: /*#__PURE__*/ z
					.object({
						items: /*#__PURE__*/ z
							.array(
								/*#__PURE__*/ z
									.object({
										id: /*#__PURE__*/ z.string().uuid(),
										kind: /*#__PURE__*/ z.literal('payment_received'),
										at: /*#__PURE__*/ z.string().datetime({ offset: true }),
										subject: HomeSubject,
										amount_paise: /*#__PURE__*/ z.union([
											/*#__PURE__*/ z.number(),
											/*#__PURE__*/ z.null()
										])
									})
									.passthrough()
							)
							.max(2)
					})
					.passthrough(),
				packing_progress: /*#__PURE__*/ z
					.object({
						packed: /*#__PURE__*/ z.number().int(),
						total: /*#__PURE__*/ z.number().int(),
						items: /*#__PURE__*/ z.array(
							/*#__PURE__*/ z
								.object({
									id: /*#__PURE__*/ z.string(),
									name: /*#__PURE__*/ z.string(),
									packed: /*#__PURE__*/ z.number().int(),
									of: /*#__PURE__*/ z.number().int()
								})
								.passthrough()
						)
					})
					.passthrough(),
				stock_alerts: /*#__PURE__*/ z
					.object({ items: /*#__PURE__*/ z.array(HomeRow).max(2) })
					.passthrough(),
				on_the_road: /*#__PURE__*/ z
					.object({
						items: /*#__PURE__*/ z
							.array(
								/*#__PURE__*/ z
									.object({
										id: /*#__PURE__*/ z.string().uuid(),
										ref: /*#__PURE__*/ z.string().optional(),
										name: /*#__PURE__*/ z.string(),
										city: /*#__PURE__*/ z.string(),
										late_days: /*#__PURE__*/ z.number().int(),
										eta: /*#__PURE__*/ z.string().optional()
									})
									.passthrough()
							)
							.max(2)
					})
					.passthrough(),
				next_visit: /*#__PURE__*/ z
					.object({
						id: /*#__PURE__*/ z.string().uuid(),
						name: /*#__PURE__*/ z.string(),
						area: /*#__PURE__*/ z.string().optional(),
						city: /*#__PURE__*/ z.string().optional(),
						at: /*#__PURE__*/ z.string().datetime({ offset: true }),
						note: /*#__PURE__*/ z.string().optional(),
						lead_id: /*#__PURE__*/ z.string().uuid()
					})
					.passthrough(),
				follow_ups: /*#__PURE__*/ z
					.object({
						count: /*#__PURE__*/ z.number().int(),
						items: /*#__PURE__*/ z
							.array(
								/*#__PURE__*/ z
									.object({
										id: /*#__PURE__*/ z.string().uuid(),
										name: /*#__PURE__*/ z.string(),
										at: /*#__PURE__*/ z.string().datetime({ offset: true }),
										stage: /*#__PURE__*/ z.string(),
										temperature: /*#__PURE__*/ z.string()
									})
									.passthrough()
							)
							.max(2)
					})
					.passthrough(),
				collections: /*#__PURE__*/ z
					.object({
						drill: /*#__PURE__*/ HomeDrill.optional(),
						today_paise: /*#__PURE__*/ z.number().int(),
						week_paise: /*#__PURE__*/ z.number().int(),
						days: /*#__PURE__*/ z
							.array(
								/*#__PURE__*/ z
									.object({ date: /*#__PURE__*/ z.string(), paise: /*#__PURE__*/ z.number().int() })
									.passthrough()
							)
							.min(7)
							.max(7)
					})
					.passthrough(),
				cheques: /*#__PURE__*/ z
					.object({
						to_deposit: HomeChequeTotal,
						post_dated_7d: HomeChequeTotal,
						in_clearing: HomeChequeTotal,
						bounced_open: HomeChequeTotal
					})
					.passthrough(),
				payment_reminders: /*#__PURE__*/ z
					.object({
						count: /*#__PURE__*/ z.number().int(),
						items: /*#__PURE__*/ z
							.array(
								/*#__PURE__*/ z
									.object({
										id: /*#__PURE__*/ z.string().uuid(),
										ref: /*#__PURE__*/ z.string(),
										name: /*#__PURE__*/ z.string(),
										due: /*#__PURE__*/ z.string(),
										days: /*#__PURE__*/ z.number().int(),
										amount_paise: /*#__PURE__*/ z.number().int()
									})
									.passthrough()
							)
							.max(2)
					})
					.passthrough()
			})
			.partial()
			.passthrough()
	})
	.passthrough();
