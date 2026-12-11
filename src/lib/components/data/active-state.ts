import type { StatusPillOption } from '#lib/components/ui/index.ts';

/**
 * A record that is switched off, never deleted (a bank account, a GST rate): its state as one `StatusPill` map, and
 * what its switch says. Every Active / Inactive pill on a settings list reads these, so none re-maps the colours.
 */
export const ACTIVE_STATE_OPTIONS: StatusPillOption[] = [
	{ value: 'active', label: 'Active', variant: 'success' },
	{ value: 'inactive', label: 'Inactive', variant: 'neutral' }
];

export type ActiveState = 'active' | 'inactive';

export const activeState = (active: boolean): ActiveState => (active ? 'active' : 'inactive');

/** What the record's switch does, as its button says it. */
export const activeToggle = (active: boolean): 'Deactivate' | 'Reactivate' =>
	active ? 'Deactivate' : 'Reactivate';

/** One row of an `ActiveListSection`: a view-model of this shape per record. */
export interface ActiveListRow {
	id: string;
	title: string;
	sub: string;
	active: boolean;
	/** How the row's switch names the record to a screen reader ("Deactivate GST 18%"); the title when omitted. */
	name?: string;
}
