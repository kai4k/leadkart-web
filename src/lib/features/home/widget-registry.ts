/**
 * Which component draws which card (OCP: a new card is an entry here). The list cards and the bar cards each share
 * one component (their config lives in `row-widgets.ts` / `meter-widgets.ts`); the campus takes the Home's kind and
 * time as well, so the screen draws it itself.
 */
import type { Component } from 'svelte';
import CollectionsCard from './components/CollectionsCard.svelte';
import MetersCard from './components/MetersCard.svelte';
import NextVisitCard from './components/NextVisitCard.svelte';
import OrdersMonthCard from './components/OrdersMonthCard.svelte';
import RouteCard from './components/RouteCard.svelte';
import RowsCard from './components/RowsCard.svelte';
import SalesTargetCard from './components/SalesTargetCard.svelte';
import TargetCard from './components/TargetCard.svelte';
import { METER_WIDGET_KEYS } from './meter-widgets.ts';
import { ROW_WIDGET_KEYS } from './row-widgets.ts';
import type { WidgetKey } from './schemas.ts';
import type { WidgetSlot } from './home-layout.ts';

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- each component types its own data; the key picks it
type Card = Component<{ slot: WidgetSlot; data: any }>;

const SHARED: Partial<Record<WidgetKey, Card>> = {
	sales_target: SalesTargetCard,
	collections: CollectionsCard,
	orders_month: OrdersMonthCard,
	target: TargetCard,
	route: RouteCard,
	next_visit: NextVisitCard
};
for (const key of ROW_WIDGET_KEYS) SHARED[key] = RowsCard;
for (const key of METER_WIDGET_KEYS) SHARED[key] = MetersCard;

export const WIDGET_COMPONENTS: Readonly<Partial<Record<WidgetKey, Card>>> = SHARED;
