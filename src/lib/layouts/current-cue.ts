/**
 * The current app in the dock and the tab bar is a trough: a fill and a shadow. Forced colours (Windows High
 * Contrast) flattens both to the canvas and makes every border one system colour, so the current item would
 * look like all the others. This gives it an inset `Highlight` outline there (an outline, not a thicker border:
 * the item must not change size, the dock has one shape). `aria-current` marks an app, `data-on` marks More while
 * it holds the current app. Shared so the dock and the tab bar cannot disagree.
 */
export const FORCED_CURRENT_CUE =
	'forced-colors:aria-[current=page]:outline-2 forced-colors:aria-[current=page]:outline-solid forced-colors:aria-[current=page]:-outline-offset-2 forced-colors:aria-[current=page]:outline-[color:Highlight] forced-colors:data-[on=true]:outline-2 forced-colors:data-[on=true]:outline-solid forced-colors:data-[on=true]:-outline-offset-2 forced-colors:data-[on=true]:outline-[color:Highlight]';
