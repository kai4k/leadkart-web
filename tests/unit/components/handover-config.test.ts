/** What a handover dialog moves (LVR-M14): the ticked records, or everything of a leaver, or a whole earlier book. */
import { describe, expect, it } from 'vitest';
import {
	handoverVars,
	leaverSelection,
	type HandoverSelection
} from '#lib/components/data/handover-config.ts';

const values = { to: 'new-owner', reason: 'left the company' };

describe('leaverSelection', () => {
	it('is the ticked records when any are ticked', () => {
		expect(leaverSelection('m1', 'Ravi', ['a', 'b'])).toEqual({
			kind: 'ids',
			ids: ['a', 'b'],
			name: 'Ravi'
		});
	});

	it('is everything the leaver holds when nothing is ticked', () => {
		expect(leaverSelection('m1', 'Ravi', [])).toEqual({
			kind: 'member',
			membershipId: 'm1',
			name: 'Ravi'
		});
	});
});

describe('handoverVars', () => {
	it('names the ticked ids and no source', () => {
		const sel: HandoverSelection = { kind: 'ids', ids: ['a'], name: 'Ravi' };
		const vars = handoverVars(sel, values);
		expect(vars).toEqual({ ...values, ids: ['a'] });
		expect(vars.from).toBeUndefined();
	});

	it("takes the leaver's membership as the source of everything they hold", () => {
		const sel: HandoverSelection = { kind: 'member', membershipId: 'm1', name: 'Ravi' };
		expect(handoverVars(sel, values)).toEqual({ ...values, from: 'm1' });
	});

	it("takes a book's hand-over id as the source", () => {
		const sel: HandoverSelection = { kind: 'batch', batchId: 'batch-9', holders: 2 };
		expect(handoverVars(sel, values)).toEqual({ ...values, from: 'batch-9' });
	});
});
