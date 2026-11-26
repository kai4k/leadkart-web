/**
 * The one segmented control (spec 7.1: "segmented (tray + clay thumb)"): a tray holding items, the current item raised
 * as a clay thumb. Tabs (segmented variant), the toggle group (segmented) and SectionNav's link row all read it, so the
 * three look and move the same and a change is made once (the same pattern as `fieldSurface`).
 *
 * The tray is for grouped areas and segmented controls; the trough is for inputs and tracks (spec 4.3), so a
 * segmented control is never a trough.
 */

/** The tray. Pass `w-full` where the control should fill its row. */
export const segmentedTrack = 'material-tray rounded-full p-1 inline-flex items-center gap-1';

/** One item at rest: a capsule, muted text that comes up on hover, the focus ring. Size and padding stay with each user. */
export const segmentedItem = [
	'rounded-full text-muted-foreground transition-colors outline-none',
	'hover:text-foreground',
	'focus-visible:ring-2 focus-visible:ring-focus'
].join(' ');

/** The current item: the clay thumb. For a plain element the caller toggles by hand (a link with `aria-current`). */
export const segmentedItemOn = 'material-clay-sm text-foreground';

/**
 * The thumb for items whose state is an attribute of a primitive. Tailwind reads class names as whole literals, so each
 * is spelled out here rather than composed; each is `segmentedItemOn` behind that primitive's state selector.
 * It never carries a `bg-*`: a fill utility beside `material-clay-sm` would win on source order (I-F1).
 */
export const segmentedOnWhen = {
	tab: 'group-data-[variant=segmented]/tabs-list:data-active:material-clay-sm data-active:text-foreground',
	toggle: 'data-[state=on]:material-clay-sm data-[state=on]:text-foreground'
};
