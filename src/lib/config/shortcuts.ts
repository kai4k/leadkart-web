/**
 * Every keyboard shortcut, one registry (W3 lists spec §5, 3.17): the shortcut sheet (`?`) reads it, so what the sheet
 * says and what the keys do never drift. The dock's `g` chords are listed from their own map (`layouts/dock-keys.ts`),
 * per the apps the viewer has. `keys` are the keys pressed together, space-separated (`Mod` is ⌘ on a Mac, Ctrl
 * elsewhere); `where` is where they act. A single key never fires inside a text field; Ctrl/Cmd+Enter and Escape do.
 */
export type ShortcutPlace = 'everywhere' | 'lists' | 'record' | 'forms';

export interface Shortcut {
	keys: string;
	label: string;
	where: ShortcutPlace;
}

export const SHORTCUTS: readonly Shortcut[] = [
	{ keys: 'Mod K', label: 'Search', where: 'everywhere' },
	{ keys: '← → ↑ ↓', label: 'Move along the dock', where: 'everywhere' },
	{ keys: 'Home End', label: 'First or last app in the dock', where: 'everywhere' },
	{ keys: '?', label: 'Show these shortcuts', where: 'everywhere' },
	// ListPane
	{ keys: 'J K', label: 'Next or previous row (also ↓ ↑)', where: 'lists' },
	{ keys: 'Enter', label: 'Open the row', where: 'lists' },
	{ keys: 'X', label: 'Select the row (also Space)', where: 'lists' },
	{ keys: '/', label: 'Search the list', where: 'lists' },
	{ keys: 'N', label: "The app's New", where: 'lists' },
	// DetailPane's `keys`, as a record offers them
	{ keys: 'C', label: 'Call', where: 'record' },
	{ keys: 'W', label: 'WhatsApp', where: 'record' },
	{ keys: 'L', label: 'Log a call', where: 'record' },
	{ keys: 'E', label: 'Edit', where: 'record' },
	// FormSheet, FormDialog, LineItemsEditor
	{ keys: 'Mod Enter', label: 'Save the form', where: 'forms' },
	{ keys: 'Esc', label: 'Close (asks first when something was typed)', where: 'forms' },
	{ keys: 'Enter', label: 'Next field of a line; after the last line, add a line', where: 'forms' }
];

/** The record keys a `DetailPane` may answer (its `keys`). */
export type RecordKey = 'c' | 'w' | 'l' | 'e';

/** The sheet's sections, in order, with their headings. */
export const SHORTCUT_PLACES: readonly { where: ShortcutPlace; heading: string }[] = [
	{ where: 'everywhere', heading: 'Anywhere' },
	{ where: 'lists', heading: 'In a list' },
	{ where: 'record', heading: 'In a record' },
	{ where: 'forms', heading: 'In a form' }
];
