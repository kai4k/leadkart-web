/**
 * Which component draws which card (OCP: a new card is an entry here). The list cards and the bar cards each share
 * one component (their config lives in `row-widgets.ts` / `meter-widgets.ts`); the rep's reminders read their own
 * data (they are not in Go's summary); the campus takes the Home's kind and time as well, so the screen draws it
 * itself.
 */
import type { Component } from 'svelte';
import CollectionsCard from './components/CollectionsCard.svelte';
import CompletenessWidget from './components/CompletenessWidget.svelte';
import MetersCard from './components/MetersCard.svelte';
import MyRemindersCard from './components/MyRemindersCard.svelte';
import NextVisitCard from './components/NextVisitCard.svelte';
import OrdersMonthCard from './components/OrdersMonthCard.svelte';
import PurchaseCard from './components/PurchaseCard.svelte';
import RowsCard from './components/RowsCard.svelte';
import WorkdayCard from './components/WorkdayCard.svelte';
import { METER_WIDGET_KEYS } from './meter-widgets.ts';
import { ROW_WIDGET_KEYS } from './row-widgets.ts';
import type { CardKey, WidgetSlot } from './home-layout.ts';
import type { HomePeriod } from './home-date-period.ts';

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- each component types its own data; the key picks it
type Card = Component<{ slot: WidgetSlot; data: any; period?: HomePeriod }>;

const SHARED: Partial<Record<CardKey, Card>> = {
	collections: CollectionsCard,
	orders_month: OrdersMonthCard,
	next_visit: NextVisitCard,
	my_reminders: MyRemindersCard,
	purchase: PurchaseCard,
	data_completeness: CompletenessWidget,
	workday: WorkdayCard
};
for (const key of ROW_WIDGET_KEYS) SHARED[key] = RowsCard;
for (const key of METER_WIDGET_KEYS) SHARED[key] = MetersCard;

export const WIDGET_COMPONENTS: Readonly<Partial<Record<CardKey, Card>>> = SHARED;
