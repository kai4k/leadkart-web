/**
 * The one look of a text-entry field (spec 7.1): a trough (`material-trough`: sunken fill, inset shadow and the
 * 3:1 field border drawn as an inset edge), the `border-field` colour as the real border (forced colours and
 * `prefers-contrast: more` keep an edge), the invalid border, and the focus ring (`ring-focus`, 3:1 on every
 * surface). `ui/input`, `ui/textarea`, `ui/select/select-trigger` and `form/field-control.ts` all read it, so a form's
 * controls line up and a change to fields is made once. Size and padding stay with each control.
 */
export const fieldSurface = [
	'material-trough border-field rounded-md text-foreground transition-colors outline-none',
	'placeholder:text-muted-foreground',
	'focus-visible:border-focus focus-visible:ring-3 focus-visible:ring-focus',
	'aria-invalid:border-destructive',
	'disabled:cursor-not-allowed disabled:opacity-50'
].join(' ');
