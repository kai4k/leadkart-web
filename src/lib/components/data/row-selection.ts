/**
 * A list row's bulk selection, handed from `ListPane` to the `ListRow` it renders through context (the pane renders
 * the caller's row snippet, so a row never needs the selection as a prop). Set per row by `SelectableRow`.
 */
import { getContext, setContext } from 'svelte';

export interface RowSelection {
	readonly selected: boolean;
	toggle(): void;
}

const KEY = Symbol('list-row-selection');

export function setRowSelection(selection: RowSelection): void {
	setContext(KEY, selection);
}

/** The selection of the row being rendered, when its list is selectable. */
export function getRowSelection(): RowSelection | undefined {
	return getContext<RowSelection | undefined>(KEY);
}
