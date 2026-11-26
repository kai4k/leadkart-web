import type { HomeWidgets, WidgetKey } from './schemas.ts';
import type { WidgetSlot } from './home-layout.ts';

/** What every widget component is given: its slot (width, app) and the data Go sent for it. */
export type WidgetProps<K extends WidgetKey> = {
	slot: WidgetSlot;
	data: NonNullable<HomeWidgets[K]>;
};
