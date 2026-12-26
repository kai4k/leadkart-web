/** What Customize does to an arrangement. Each returns a new one, so the draft sees the change. */
import { MAX_LANE_CARDS, shortestLane, type Arrangement } from './home-layout.ts';

/** Swap a card with the previous (`-1`) or next (`1`) card of its lane that has a row. */
export function moveCard(
	a: Arrangement,
	key: string,
	step: -1 | 1,
	hasRow: (key: string) => boolean
): Arrangement {
	const lanes = a.lanes.map((lane) => {
		const rows = lane.filter(hasRow);
		const other = rows.includes(key) ? rows[rows.indexOf(key) + step] : undefined;
		return other === undefined
			? lane
			: lane.map((k) => (k === key ? other : k === other ? key : k));
	});
	return { ...a, lanes };
}

/** To the foot of another lane; a full lane takes no more. */
export function moveToLane(a: Arrangement, key: string, to: number): Arrangement {
	if (a.lanes[to].includes(key) || a.lanes[to].length >= MAX_LANE_CARDS) return a;
	const lanes = a.lanes.map((lane) => lane.filter((k) => k !== key));
	lanes[to].push(key);
	return { ...a, lanes };
}

export function setHidden(a: Arrangement, key: string, hidden: boolean): Arrangement {
	const others = a.hidden.filter((k) => k !== key);
	return { ...a, hidden: hidden ? [...others, key] : others };
}

export function addCard(a: Arrangement, key: string): Arrangement {
	return setHidden(moveToLane(a, key, shortestLane(a.lanes)), key, false);
}
