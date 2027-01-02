/**
 * The shell's one bottom place: the tab bar holds it, the bulk-action bar takes it while rows are
 * selected and gives it back. Claims are counted, so two lists never strand it.
 */
import { createRawSnippet } from 'svelte';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
	createShellBottomSlot,
	PHONE_SHELL_MEDIA,
	phoneShellOf
} from '#lib/layouts/shell-bottom-slot.svelte.ts';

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
		const a = createRawSnippet(() => ({ render: () => '<p>a</p>' }));
		const b = createRawSnippet(() => ({ render: () => '<p>b</p>' }));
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

describe('phoneShellOf: the one phone condition for a component (review prodweb-A-rest M5)', () => {
	it('inside the shell it is the tab bar slot: the one condition CSS decides', () => {
		const slot = createShellBottomSlot();
		const phone = phoneShellOf(slot, () => true);
		expect(phone.current).toBe(false);
		slot.setPhone(true);
		expect(phone.current).toBe(true);
	});

	it('outside the shell (sign-in, legal pages) it falls back to the phone media query', () => {
		let matches = false;
		const phone = phoneShellOf(undefined, () => matches);
		expect(phone.current).toBe(false);
		matches = true;
		expect(phone.current).toBe(true);
	});

	it('the fallback query is the phone variant of src/app.css, as a media query', () => {
		const css = readFileSync('src/app.css', 'utf8');
		expect(css).toContain('@container desk (width <= 40rem)');
		expect(css).toMatch(/@media \(pointer: coarse\) \{\s*@container desk \(width <= 47\.5rem\)/);
		expect(PHONE_SHELL_MEDIA).toBe('(width <= 40rem), (pointer: coarse) and (width <= 47.5rem)');
	});
});
