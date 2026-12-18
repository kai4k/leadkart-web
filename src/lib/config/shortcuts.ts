/**
 * Every keyboard shortcut the product has, one table (W3 lists spec §5, 3.17). The shortcut sheet (`?`) never lists
 * this table: it lists the shortcuts the page has REGISTERED (`useShortcuts`, `#lib/hooks/use-shortcuts.svelte.ts`):
 * the component that handles a key registers its id while it is mounted, so the sheet can only say what a key on this
 * page does. The dock's `g` chords are listed from their own map (`layouts/dock-keys.ts`), per the apps the viewer has.
 *
 * `keys` are alternatives, each a combination pressed together (`[['J'], ['↓']]`: J or ↓; `[['Mod', 'K']]`: Mod and
 * K together; `Mod` is ⌘ on a Mac, Ctrl elsewhere). `where` is where they act. A single key never fires inside a text
 * field; Ctrl/Cmd+Enter and Escape do. The single keys that act beyond the focused control (`/`, `n`, `?`, a record's
 * keys, the `g` chords) are off while the person has "Single-key shortcuts" off (Look and feel; WCAG 2.1.4).
 */
export type ShortcutPlace = 'everywhere' | 'lists' | 'record' | 'forms';

export interface Shortcut {
	id: ShortcutId;
	keys: readonly (readonly string[])[];
	/** an `en.json` key */
	label: string;
	where: ShortcutPlace;
}

export const SHORTCUTS = [
	// Topbar
	{ id: 'search', keys: [['Mod', 'K']], label: 'shell.shortcuts.search', where: 'everywhere' },
	{ id: 'new', keys: [['N']], label: 'shell.shortcuts.new', where: 'everywhere' },
	// Dock
	{
		id: 'dock-move',
		keys: [['←'], ['→'], ['↑'], ['↓']],
		label: 'shell.shortcuts.dockMove',
		where: 'everywhere'
	},
	{
		id: 'dock-ends',
		keys: [['Home'], ['End']],
		label: 'shell.shortcuts.dockEnds',
		where: 'everywhere'
	},
	{ id: 'help', keys: [['?']], label: 'shell.shortcuts.help', where: 'everywhere' },
	// ListPane (createKeyboardListNav) and ListToolbar
	{ id: 'list-next', keys: [['J'], ['↓']], label: 'shell.shortcuts.listNext', where: 'lists' },
	{ id: 'list-prev', keys: [['K'], ['↑']], label: 'shell.shortcuts.listPrev', where: 'lists' },
	{ id: 'list-ends', keys: [['Home'], ['End']], label: 'shell.shortcuts.listEnds', where: 'lists' },
	{ id: 'list-open', keys: [['Enter']], label: 'shell.shortcuts.listOpen', where: 'lists' },
	{
		id: 'list-select',
		keys: [['X'], ['Space']],
		label: 'shell.shortcuts.listSelect',
		where: 'lists'
	},
	{ id: 'list-search', keys: [['/']], label: 'shell.shortcuts.listSearch', where: 'lists' },
	// DetailPane's `keys`, as a record offers them
	{ id: 'record-c', keys: [['C']], label: 'shell.shortcuts.recordCall', where: 'record' },
	{ id: 'record-w', keys: [['W']], label: 'shell.shortcuts.recordWhatsapp', where: 'record' },
	{ id: 'record-l', keys: [['L']], label: 'shell.shortcuts.recordLogCall', where: 'record' },
	{ id: 'record-e', keys: [['E']], label: 'shell.shortcuts.recordEdit', where: 'record' },
	// FormSheet / FormDialog (createFormSurface), LineItemsEditor
	{ id: 'form-save', keys: [['Mod', 'Enter']], label: 'shell.shortcuts.formSave', where: 'forms' },
	{ id: 'form-close', keys: [['Esc']], label: 'shell.shortcuts.formClose', where: 'forms' },
	{ id: 'line-next', keys: [['Enter']], label: 'shell.shortcuts.lineNext', where: 'forms' }
] as const satisfies readonly {
	id: string;
	keys: readonly (readonly string[])[];
	label: string;
	where: ShortcutPlace;
}[];

export type ShortcutId = (typeof SHORTCUTS)[number]['id'];

/** The record keys a `DetailPane` may answer (its `keys`). */
export type RecordKey = 'c' | 'w' | 'l' | 'e';

/** A record key's entry in the table. */
export const RECORD_SHORTCUT: Readonly<Record<RecordKey, ShortcutId>> = {
	c: 'record-c',
	w: 'record-w',
	l: 'record-l',
	e: 'record-e'
};

/** The sheet's sections, in order, with their headings (`en.json` keys). */
export const SHORTCUT_PLACES: readonly { where: ShortcutPlace; heading: string }[] = [
	{ where: 'everywhere', heading: 'shell.shortcuts.anywhere' },
	{ where: 'lists', heading: 'shell.shortcuts.inList' },
	{ where: 'record', heading: 'shell.shortcuts.inRecord' },
	{ where: 'forms', heading: 'shell.shortcuts.inForm' }
];
