/**
 * The one look of a text-entry field (spec 7.1): a trough (`material-trough`: sunken fill, inset shadow, and the 3:1
 * field border drawn as an inset edge; forced colours and `prefers-contrast: more` get a real edge from the trough's
 * `--solid-edge` border), the invalid border, and the focus ring (`ring-focus`, 3:1 on every surface). There is no
 * `border-field` class here: the trough's `border` shorthand comes after it in the stylesheet and would reset it.
 *
 * Three shapes, one look:
 * - `fieldSurface`: the element IS the field (`ui/input`, `ui/textarea`, `select-trigger`, `form/field-control.ts`).
 * - `fieldFrame`: a wrapper around the real focusable child (the TagInput frame, the command input row, the calendar
 *   caption selects). The same trough, with the focus ring read from the child via `has-[:focus-visible]`, so it
 *   shows on keyboard focus only.
 * - `fieldBare`: the control INSIDE a `fieldFrame` (`<Input bare>`): the frame draws the trough and the ring, so the
 *   control keeps only the parts of the look that are its own (no outline, the placeholder, the disabled cursor).
 *
 * A form's controls line up and a change to fields is made once. Size and padding stay with each control.
 */
const trough = 'material-trough rounded-md text-foreground transition-colors outline-none';
const placeholder = 'placeholder:text-muted-foreground';
const disabledCursor = 'disabled:cursor-not-allowed';

export const fieldSurface = [
	trough,
	placeholder,
	'focus-visible:border-focus focus-visible:ring-3 focus-visible:ring-focus',
	'aria-invalid:border-destructive',
	`${disabledCursor} disabled:opacity-50`
].join(' ');

export const fieldFrame = [
	trough,
	'has-[:focus-visible]:border-focus has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-focus',
	'has-[[aria-invalid=true]]:border-destructive'
].join(' ');

export const fieldBare = ['outline-none', placeholder, disabledCursor].join(' ');
