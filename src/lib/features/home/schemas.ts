/**
 * The Home summary as Go sends it (`GET /v1/home/summary?kind=`): the generated contract, unchanged. Money is integer
 * paise, instants are RFC 3339, and a widget the caller may not see, or that Go does not build, is ABSENT from
 * `widgets` (never null). No sentence comes from Go: every line is worded here from the structured fields.
 *
 * Absent by Go's ruling, so no screen draws them: the route and nearby leads (`route`), cheques to deposit, the
 * discount and write-off approvals (only `permission` requests exist), a dispatch pickup time and carrier, and the
 * packing items. The sales target and goal (`sales_target`, `target`, a team member's `target_paise`) are present
 * once a target is set, and absent until then.
 */
import type { z } from 'zod';
import { HomeSummary as GoHomeSummary } from '#lib/api/generated/contract/home.ts';
import { ListRemindersResponse as GoListRemindersResponse } from '#lib/api/generated/contract/crm.ts';
import { PurchaseSummary as GoPurchaseSummary } from '#lib/api/generated/contract/purchase.ts';

/**
 * `GET /purchase/summary`: what waits to be received, billed and paid (Home's Purchase card; only Home reads it). Read
 * with the generated contract, not the Purchase feature's schemas, so the Home page loads neither the Purchase app
 * nor the rest of its contract.
 */
export const purchaseSummarySchema = GoPurchaseSummary;
export type PurchaseSummaryDto = z.output<typeof purchaseSummarySchema>;

/** The reminders that remind the caller (`GET /crm/reminders?responsible=me`): the rep Home's card reads them itself. */
export const myRemindersSchema = GoListRemindersResponse;
export type MyReminders = z.output<typeof myRemindersSchema>;
export type MyReminderDto = MyReminders['items'][number];

// shortcut: Go's openapi says Collections has exactly seven days, but a period other than this month sends every day
// of it; drop the override once the spec is fixed.
const GoCollections = GoHomeSummary.shape.widgets.shape.collections.unwrap();
export const homeSummarySchema = GoHomeSummary.extend({
	widgets: GoHomeSummary.shape.widgets.extend({
		collections: GoCollections.extend({
			days: GoCollections.shape.days.element.array()
		}).optional()
	})
});
export type HomeSummary = z.output<typeof homeSummarySchema>;
export type HomeKind = HomeSummary['kind'];
/** The member's saved arrangement of this Home; absent while impersonating. */
export type HomeLayoutDto = NonNullable<HomeSummary['layout']>;

export type HomeWidgets = HomeSummary['widgets'];
export type WidgetKey = keyof HomeWidgets;

type Widget<K extends WidgetKey> = NonNullable<HomeWidgets[K]>;

/** What a row is about; every key is optional and the view-model words the line from the keys the `kind` uses. */
export type Subject = Row['subject'];
export type Row = Widget<'today'>['items'][number];
export type RowFlag = NonNullable<Row['flag']>;

export type Campus = Widget<'campus'>;
export type Station = Campus['stations'][number];
export type StationKey = Station['key'];
