/**
 * The shell's one bottom place: the tab bar holds it, the bulk-action bar takes it while rows are
 * selected and gives it back. Claims are counted, so two lists never strand it.
 */
import { describe, expect, it } from 'vitest';
import { createShellBottomSlot } from '#lib/layouts/shell-bottom-slot.svelte.ts';

describe('shellBottomSlot', () => {
	it('is the tabs until someone claims it', () => {
		const slot = createShellBottomSlot();
		expect(slot.occupant).toBe('tabs');
		expect(slot.content).toBeNull();
		expect(slot.phone).toBe(false);
	});

	it('a bulk claim takes the slot and the release gives it back', () => {
		const slot = createShellBottomSlot();
		const release = slot.claim('bulk');
		expect(slot.occupant).toBe('bulk');
		release();
		expect(slot.occupant).toBe('tabs');
	});

	it('releasing twice is harmless and never frees another claim', () => {
		const slot = createShellBottomSlot();
		const first = slot.claim('bulk');
		const second = slot.claim('bulk');
		first();
		first();
		expect(slot.occupant).toBe('bulk');
		second();
		expect(slot.occupant).toBe('tabs');
	});

	it('the latest claim draws the content', () => {
		const slot = createShellBottomSlot();
		const a = (() => {}) as never;
		const b = (() => {}) as never;
		const releaseA = slot.claim('bulk', a);
		const releaseB = slot.claim('bulk', b);
		expect(slot.content).toBe(b);
		releaseB();
		expect(slot.content).toBe(a);
		releaseA();
		expect(slot.content).toBeNull();
	});

	it('learns whether this is the phone shell from the tab bar', () => {
		const slot = createShellBottomSlot();
		slot.setPhone(true);
		expect(slot.phone).toBe(true);
		slot.setPhone(false);
		expect(slot.phone).toBe(false);
	});
});
