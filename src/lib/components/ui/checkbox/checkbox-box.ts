/**
 * The box of a checkbox: a trough that fills with the brand indicator when checked and draws no shadow layer then.
 * `ui/checkbox` and the FilterBar checklist (a menu row that only looks like a checkbox) both use it, so the two never
 * drift. A `data-checked` variant out-ranks the trough's fill, which a plain `bg-*` would not.
 */
export const checkboxBox = [
	'material-trough flex size-4 shrink-0 items-center justify-center rounded-[4px] transition-colors',
	'data-checked:border-primary-indicator data-checked:bg-primary-indicator data-checked:text-primary-indicator-foreground data-checked:shadow-none'
].join(' ');
