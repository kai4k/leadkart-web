/**
 * What `ListPane` hands each `ListRow` it renders, through context (the pane renders the caller's row snippet, so a
 * row never needs these as props). Set per row by `PaneRow`: the row's bulk selection, when the list is selectable,
 * and its place in the pane's roving focus (`createKeyboardListNav`: one row is the tab stop).
 */
import { getContext, setContext } from 'svelte';
import type { Attachment } from 'svelte/attachments';

export interface RowSelection {
	readonly selected: boolean;
	toggle(): void;
}

/** The row's place in its pane's roving tabindex. */
export interface RowNav {
	/** 0 for the pane's current row, -1 for the rest */
	readonly tabindex: 0 | -1;
	/** on the row's own link or button: the element the pane's keys move focus to */
	readonly attach: Attachment<HTMLElement>;
	/** focus arrived on the row (a click, Tab): it becomes the current row */
	focused(): void;
}

const SELECTION = Symbol('list-row-selection');
const NAV = Symbol('list-row-nav');

export function setRowSelection(selection: RowSelection): void {
	setContext(SELECTION, selection);
}

/** The selection of the row being rendered, when its list is selectable. */
export function getRowSelection(): RowSelection | undefined {
	return getContext<RowSelection | undefined>(SELECTION);
}

export function setRowNav(nav: RowNav): void {
	setContext(NAV, nav);
}

/** The roving focus of the row being rendered, when a `ListPane` renders it. */
export function getRowNav(): RowNav | undefined {
	return getContext<RowNav | undefined>(NAV);
}
