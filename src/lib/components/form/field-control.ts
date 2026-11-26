import { fieldSurface } from '#lib/components/ui/field/field-surface.ts';

/**
 * The one look of a field control that is not a generated `ui/input`: the native Select, the
 * Combobox / DatePicker / DateRangePicker triggers and the FilterBar multi-select trigger. The same surface as
 * `ui/input` (`fieldSurface`: trough, `ring-focus`) plus its size (`h-10`), so every control in a form lines up.
 * A wrapper around a focusable child (the TagInput frame) uses `fieldFrame` instead. Extracted at the fourth user
 * (Rule of Three).
 */
export const fieldControlClass = [
	fieldSurface,
	'flex h-10 w-full items-center px-4 text-base md:text-sm'
].join(' ');
