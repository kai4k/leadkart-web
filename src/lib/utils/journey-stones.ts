/**
 * The stage stones of a record that walks a fixed journey (a lead to its win, an order to completion), as the
 * `Stepper` `variant="stones"` draws them. Behind the current stone: complete; the current one: current; ahead:
 * pending. The last stone reached is the journey done, so every stone is complete. A record that left the journey
 * (`errorStone`: lost, cancelled) shows the journey pending and one more stone, that one, in error. Any other state
 * off the journey (a draft before it starts) shows the journey pending.
 */

/** The same four states as the Stepper's steps. */
export type StoneState = 'pending' | 'current' | 'complete' | 'error';

export interface Stone<K extends string> {
	key: K;
	label: string;
	state: StoneState;
}

export function journeyStones<K extends string>(
	journey: readonly K[],
	current: K,
	label: (key: K) => string,
	errorStone?: K
): Stone<K>[] {
	const at = journey.indexOf(current);
	const done = at === journey.length - 1;
	const stateOf = (i: number): StoneState => {
		if (at < 0) return 'pending';
		if (done || i < at) return 'complete';
		return i === at ? 'current' : 'pending';
	};
	const stones = journey.map((key, i) => ({ key, label: label(key), state: stateOf(i) }));
	return current === errorStone
		? [...stones, { key: current, label: label(current), state: 'error' }]
		: stones;
}
