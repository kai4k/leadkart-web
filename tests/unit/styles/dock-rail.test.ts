/**
 * The side rail seats every pinned app at once. Its size comes from the room for this many apps, so the number is
 * pinned to the set `?apps=all` shows (every app in `APPS`): an app added without raising it fails here.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { APPS } from '#lib/config/nav.ts';

const css = readFileSync('src/styles/theme/layouts.css', 'utf8');

describe('the side rail', () => {
	it('is sized for every app', () => {
		const slots = /--dock-rail-slots:\s*(\d+);/.exec(css);
		expect(slots, 'the rail declares --dock-rail-slots').not.toBeNull();
		expect(Number(slots?.[1])).toBe(APPS.length);
	});
	it('derives the pebble from its room', () => {
		expect(css).toMatch(/--shell-dock-pebble:\s*max\(/);
	});
});

describe('the rail reads its measures from tokens', () => {
	const room = /--dock-rail-room:\s*calc\(([\s\S]*?)\);/.exec(css)?.[1] ?? '';
	it('has no bare length in its room, only tokens', () => {
		expect(room).not.toBe('');
		expect(room).not.toMatch(/\d(rem|px)\b/);
	});
	it('the label room and the bottom item floor come from one name floor', () => {
		expect(css).toMatch(/--dock-label-room:\s*calc\(var\(--dock-name-floor\)/);
		expect(css).toMatch(/--dock-item-min-w:\s*calc\(var\(--dock-name-floor\)/);
	});
});
