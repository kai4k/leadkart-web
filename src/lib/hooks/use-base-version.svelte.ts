/**
 * The version a form's edits started from, for a save that Go checks against it (409 when it moved). A background
 * refetch moves `current`, not the held version: without this a save would carry the other person's version and
 * overwrite what they wrote.
 */
export interface BaseVersion {
	/** what to send: the held version, or the current one when nothing is held */
	readonly value: number;
	/** call on every edit: the first one holds the version on screen */
	hold(): void;
	/** the edits are gone (saved, discarded), or Go refused the version and the person has been shown the new one */
	release(): void;
}

export function createBaseVersion(current: () => number): BaseVersion {
	let held = $state<number | null>(null);
	return {
		get value() {
			return held ?? current();
		},
		hold() {
			held ??= current();
		},
		release() {
			held = null;
		}
	};
}
