/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The schemas of the `home` operations of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ErrorResponse } from './common';

export const HomePeekRow = /*#__PURE__*/ z
	.object({
		id: z.string(),
		name: z.string(),
		ref: z.string().optional(),
		place: z.string().optional(),
		days: z.number().int().optional(),
		items: z.number().int().optional(),
		amount_paise: z.number().int().optional()
	})
	.passthrough();
export const HomeSubject = /*#__PURE__*/ z
	.object({
		name: z.string(),
		ref: z.string(),
		place: z.string(),
		at: z.string().datetime({ offset: true }),
		minutes: z.number().int(),
		days: z.number().int(),
		product: z.string(),
		batch: z.string(),
		boxes: z.number().int(),
		carrier: z.string(),
		items: z.number().int(),
		stage: z.string()
	})
	.partial()
	.passthrough();
export const HomeRow = /*#__PURE__*/ z
	.object({
		id: z.string(),
		kind: z.string(),
		flag: z.union([
			z.enum(['overdue', 'expiring', 'expired', 'late', 'over_24h', 'held', 'low']),
			z.null()
		]),
		subject: HomeSubject,
		amount_paise: z.union([z.number(), z.null()])
	})
	.passthrough();
export const HomeChequeTotal = /*#__PURE__*/ z
	.object({ count: z.number().int(), paise: z.number().int() })
	.passthrough();
export const HomeSummary = /*#__PURE__*/ z
	.object({
		kind: z.enum(['owner', 'office', 'rep', 'accounts']),
		as_of: z.string().datetime({ offset: true }),
		company_name: z.string(),
		scope: z.enum(['own', 'team', 'all']),
		widgets: z
			.object({
				orders_month: z
					.object({
						period: z.string(),
						total: z.number().int(),
						by_state: z.array(
							z.object({ state: z.string(), count: z.number().int().gte(1) }).passthrough()
						),
						open: z.number().int(),
						waiting_over_24h_for_invoice: z.number().int()
					})
					.passthrough(),
				my_orders: z
					.object({
						items: z
							.array(
								z
									.object({
										id: z.string().uuid(),
										ref: z.string(),
										name: z.string(),
										total_paise: z.number().int(),
										state: z.string()
									})
									.passthrough()
							)
							.max(2)
					})
					.passthrough(),
				invoices_to_raise: z
					.object({
						count: z.number().int(),
						items: z
							.array(
								z
									.object({
										id: z.string().uuid(),
										ref: z.string(),
										name: z.string(),
										place: z.string(),
										items: z.number().int(),
										flag: z.union([z.literal('over_24h'), z.null()]),
										amount_paise: z.number().int()
									})
									.passthrough()
							)
							.max(2)
					})
					.passthrough(),
				campus: z
					.object({
						stations: z.array(
							z
								.object({
									key: z.enum(['leads', 'orders', 'stock', 'dispatch', 'team', 'payments']),
									count: z.number().int(),
									attention: z.number().int(),
									amount_paise: z.number().int().optional(),
									queue: z
										.object({
											waiting: z.number().int(),
											over_24h: z.number().int(),
											late: z.number().int()
										})
										.passthrough()
								})
								.passthrough()
						),
						vans: z
							.array(
								z
									.object({
										id: z.string().uuid(),
										ref: z.string().optional(),
										city: z.string(),
										late_days: z.number().int()
									})
									.passthrough()
							)
							.max(8)
							.optional(),
						orders_in_today: z.number().int().optional(),
						peeks: z
							.object({
								payments: z
									.object({
										amount_paise: z.number().int(),
										overdue_paise: z.number().int(),
										overdue_customers: z.number().int(),
										came_in_today_paise: z.number().int(),
										rows: z.array(HomePeekRow).max(3)
									})
									.passthrough(),
								dispatch: z
									.object({
										to_send: z.number().int(),
										late: z.number().int(),
										rows: z.array(HomePeekRow).max(3)
									})
									.passthrough()
							})
							.partial()
							.passthrough()
							.optional()
					})
					.passthrough(),
				today: z.object({ items: z.array(HomeRow), count: z.number().int() }).passthrough(),
				payments_age: z
					.object({
						to_collect_paise: z.number().int(),
						overdue_paise: z.number().int(),
						buckets: z.array(
							z
								.object({
									id: z.enum(['not_due', '1-30', '31-60', '61-90', '90+']),
									paise: z.number().int()
								})
								.passthrough()
						),
						customers_over_30: z.number().int()
					})
					.passthrough(),
				approvals: z
					.object({
						count: z.number().int(),
						count_capped: z.boolean().optional(),
						oldest_at: z.string().datetime({ offset: true }).optional(),
						items: z
							.array(
								z
									.object({
										id: z.string().uuid(),
										kind: z.enum(['permission', 'discount_override', 'write_off']),
										requester_name: z.string(),
										ref: z.string().optional(),
										detail_pct: z.number().optional(),
										limit_pct: z.number().optional(),
										amount_paise: z.number().int().optional()
									})
									.passthrough()
							)
							.max(2)
					})
					.passthrough(),
				top_products: z
					.object({
						period: z.string(),
						items: z
							.array(
								z
									.object({
										id: z.string().uuid(),
										label: z.string(),
										value_paise: z.number().int(),
										of_paise: z.union([z.number(), z.null()])
									})
									.passthrough()
							)
							.max(5)
					})
					.passthrough(),
				team_performance: z
					.object({
						period: z.string(),
						items: z
							.array(
								z
									.object({
										person_id: z.string().uuid(),
										name: z.string(),
										sold_paise: z.number().int(),
										target_paise: z.number().int().optional()
									})
									.passthrough()
							)
							.max(5)
					})
					.passthrough(),
				sales_target: z
					.object({
						period: z.string(),
						day: z.number().int(),
						days: z.number().int(),
						sold_paise: z.number().int(),
						goal_paise: z.number().int().optional(),
						previous_pace_paise: z.number().int(),
						series: z.array(z.number().int())
					})
					.passthrough(),
				target: z
					.object({
						period: z.string(),
						sold_paise: z.number().int(),
						target_paise: z.number().int(),
						days_left: z.number().int()
					})
					.passthrough(),
				recent_activity: z
					.object({
						items: z
							.array(
								z
									.object({
										id: z.string().uuid(),
										kind: z.literal('payment_received'),
										at: z.string().datetime({ offset: true }),
										subject: HomeSubject,
										amount_paise: z.union([z.number(), z.null()])
									})
									.passthrough()
							)
							.max(2)
					})
					.passthrough(),
				packing_progress: z
					.object({
						packed: z.number().int(),
						total: z.number().int(),
						items: z.array(
							z
								.object({
									id: z.string(),
									name: z.string(),
									packed: z.number().int(),
									of: z.number().int()
								})
								.passthrough()
						)
					})
					.passthrough(),
				stock_alerts: z.object({ items: z.array(HomeRow).max(2) }).passthrough(),
				on_the_road: z
					.object({
						items: z
							.array(
								z
									.object({
										id: z.string().uuid(),
										ref: z.string().optional(),
										name: z.string(),
										city: z.string(),
										late_days: z.number().int(),
										eta: z.string().optional()
									})
									.passthrough()
							)
							.max(2)
					})
					.passthrough(),
				next_visit: z
					.object({
						id: z.string().uuid(),
						name: z.string(),
						area: z.string().optional(),
						city: z.string().optional(),
						at: z.string().datetime({ offset: true }),
						note: z.string().optional(),
						lead_id: z.string().uuid()
					})
					.passthrough(),
				follow_ups: z
					.object({
						count: z.number().int(),
						items: z
							.array(
								z
									.object({
										id: z.string().uuid(),
										name: z.string(),
										at: z.string().datetime({ offset: true }),
										stage: z.string(),
										temperature: z.string()
									})
									.passthrough()
							)
							.max(2)
					})
					.passthrough(),
				collections: z
					.object({
						today_paise: z.number().int(),
						week_paise: z.number().int(),
						days: z
							.array(z.object({ date: z.string(), paise: z.number().int() }).passthrough())
							.min(7)
							.max(7)
					})
					.passthrough(),
				cheques: z
					.object({
						to_deposit: HomeChequeTotal,
						post_dated_7d: HomeChequeTotal,
						in_clearing: HomeChequeTotal,
						bounced_open: HomeChequeTotal
					})
					.passthrough(),
				payment_reminders: z
					.object({
						count: z.number().int(),
						items: z
							.array(
								z
									.object({
										id: z.string().uuid(),
										ref: z.string(),
										name: z.string(),
										due: z.string(),
										days: z.number().int(),
										amount_paise: z.number().int()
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

export { ErrorResponse };
