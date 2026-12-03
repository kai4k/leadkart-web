/**
 * The dock's keyboard rules: the `g` then letter chord map and the roving-focus arithmetic. Pure functions.
 */
import { describe, expect, it } from 'vitest';
import { dockChord, isTypingTarget, nextIndex } from '#lib/layouts/dock-keys.ts';

describe('dockChord', () => {
	it.each([
		['h', 'home'],
		['l', 'leads'],
		['o', 'orders'],
		['s', 'stock'],
		['u', 'purchase'],
		['t', 'team'],
		[',', 'settings'],
		['c', 'companies'],
		['p', 'people']
	] as const)('%s opens %s', (key, app) => {
		expect(dockChord(key)).toBe(app);
	});

	it('ignores every other key, and is not case-sensitive', () => {
		expect(dockChord('x')).toBeNull();
		expect(dockChord('Enter')).toBeNull();
		expect(dockChord('')).toBeNull();
		expect(dockChord('T')).toBe('team');
	});
});

describe('nextIndex', () => {
	it('moves along the dock and wraps (horizontal: left and right)', () => {
		expect(nextIndex(0, 'ArrowRight', 4, 'horizontal')).toBe(1);
		expect(nextIndex(3, 'ArrowRight', 4, 'horizontal')).toBe(0);
		expect(nextIndex(0, 'ArrowLeft', 4, 'horizontal')).toBe(3);
		expect(nextIndex(2, 'ArrowLeft', 4, 'horizontal')).toBe(1);
	});

	it('moves along the dock and wraps (vertical: up and down)', () => {
		expect(nextIndex(0, 'ArrowDown', 4, 'vertical')).toBe(1);
		expect(nextIndex(3, 'ArrowDown', 4, 'vertical')).toBe(0);
		expect(nextIndex(0, 'ArrowUp', 4, 'vertical')).toBe(3);
	});

	it('leaves the other axis alone', () => {
		expect(nextIndex(1, 'ArrowDown', 4, 'horizontal')).toBe(1);
		expect(nextIndex(1, 'ArrowUp', 4, 'horizontal')).toBe(1);
		expect(nextIndex(1, 'ArrowLeft', 4, 'vertical')).toBe(1);
		expect(nextIndex(1, 'ArrowRight', 4, 'vertical')).toBe(1);
	});

	it('Home and End jump to the ends in either orientation', () => {
		expect(nextIndex(2, 'Home', 5, 'horizontal')).toBe(0);
		expect(nextIndex(2, 'End', 5, 'horizontal')).toBe(4);
		expect(nextIndex(2, 'Home', 5, 'vertical')).toBe(0);
		expect(nextIndex(2, 'End', 5, 'vertical')).toBe(4);
	});

	it('stays put on an empty or one-item dock', () => {
		expect(nextIndex(0, 'ArrowRight', 1, 'horizontal')).toBe(0);
		expect(nextIndex(0, 'End', 0, 'horizontal')).toBe(0);
	});
});

describe('isTypingTarget', () => {
	it('is true for text fields and editable content, false for links and buttons', () => {
		const input = document.createElement('input');
		const textarea = document.createElement('textarea');
		const select = document.createElement('select');
		const editable = document.createElement('div');
		editable.setAttribute('contenteditable', 'true');
		expect(isTypingTarget(input)).toBe(true);
		expect(isTypingTarget(textarea)).toBe(true);
		expect(isTypingTarget(select)).toBe(true);
		expect(isTypingTarget(editable)).toBe(true);
		expect(isTypingTarget(document.createElement('a'))).toBe(false);
		expect(isTypingTarget(document.createElement('button'))).toBe(false);
		expect(isTypingTarget(null)).toBe(false);
	});
});
