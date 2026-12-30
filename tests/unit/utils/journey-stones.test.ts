/**
 * The stage stones of a record that walks a journey (a lead to its win, an order to completion): the stones behind
 * the current one are complete, the current one is current, the last one reached is all complete, and a record that
 * left the journey (lost, cancelled) shows every stone pending plus one terminal stone in error.
 */
import { describe, expect, it } from 'vitest';
import { journeyStones } from '#lib/utils/journey-stones.ts';
import { stageStones } from '#lib/features/leads/view-models.ts';
import { orderStones } from '#lib/features/orders/order-advance.ts';

type K = 'a' | 'b' | 'c' | 'gone' | 'draft';
const JOURNEY: readonly K[] = ['a', 'b', 'c'];
const label = (k: K) => k.toUpperCase();
const states = (current: K, error?: K) =>
	journeyStones(JOURNEY, current, label, error).map((s) => `${s.key}:${s.state}`);

describe('journeyStones', () => {
	it('marks the stones behind complete, the current one current and the rest pending', () => {
		expect(states('b')).toEqual(['a:complete', 'b:current', 'c:pending']);
	});

	it('the last stone reached completes the journey', () => {
		expect(states('c')).toEqual(['a:complete', 'b:complete', 'c:complete']);
	});

	it('a record that left the journey shows it pending plus its terminal stone in error', () => {
		expect(states('gone', 'gone')).toEqual(['a:pending', 'b:pending', 'c:pending', 'gone:error']);
	});

	it('a state before the journey shows every stone pending and no error stone', () => {
		expect(states('draft', 'gone')).toEqual(['a:pending', 'b:pending', 'c:pending']);
	});

	it('labels every stone', () => {
		expect(journeyStones(JOURNEY, 'a', label).map((s) => s.label)).toEqual(['A', 'B', 'C']);
	});
});

describe('leads and orders share it', () => {
	it('a lost lead and a cancelled order end on an error stone', () => {
		expect(stageStones('lost').at(-1)).toEqual({ key: 'lost', label: 'Lost', state: 'error' });
		expect(orderStones({ state: 'cancelled' }).at(-1)).toMatchObject({
			key: 'cancelled',
			state: 'error'
		});
	});

	it('a draft order (not yet on the journey) has no stone current and no error stone', () => {
		const stones = orderStones({ state: 'quotation_draft' });
		expect(stones.every((s) => s.state === 'pending')).toBe(true);
		expect(stones.some((s) => s.key === 'cancelled')).toBe(false);
	});
});
