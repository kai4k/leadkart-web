/**
 * createDraft: a form's edits kept apart from the server's version, so a background refetch (window focus, an
 * invalidation, another tab's save) never overwrites what the person is typing or ticking.
 *
 *   - untouched, the draft IS the server value: a refetch shows straight through
 *   - once edited, the draft holds the edits and remembers the server version it started from (`base`)
 *   - `changedElsewhere`: the server version moved under the edits; the form says so and offers `reset()`
 *     (take the new version) beside its save (keep the edits; the save is the person's choice)
 *   - editing back to the server value is clean again; call `reset()` after a save landed (the mutation's own
 *     `onSuccess` runs after its writes are in the cache) so the next refetch shows through again
 *
 * `equals` decides what counts as the same value (a set of permissions in another order is the same set).
 */
export interface Draft<T> {
	/** what the form shows and binds: the edits, or the server value when there are none */
	value: T;
	/** the person changed something the server does not hold */
	readonly dirty: boolean;
	/** the server version moved since the person started editing */
	readonly changedElsewhere: boolean;
	/** drop the edits: the form shows the server value again */
	reset(): void;
}

const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function createDraft<T>(
	server: () => T,
	equals: (a: T, b: T) => boolean = sameJson
): Draft<T> {
	const current = $derived(server());
	let editing = $state(false);
	let edited = $state.raw<T | undefined>(undefined);
	let base = $state.raw<T | undefined>(undefined);

	return {
		get value() {
			return editing ? (edited as T) : current;
		},
		set value(next: T) {
			if (equals(next, current)) {
				editing = false;
				edited = undefined;
				base = undefined;
				return;
			}
			if (!editing) base = current;
			editing = true;
			edited = next;
		},
		get dirty() {
			return editing;
		},
		get changedElsewhere() {
			return editing && !equals(current, base as T);
		},
		reset() {
			editing = false;
			edited = undefined;
			base = undefined;
		}
	};
}
