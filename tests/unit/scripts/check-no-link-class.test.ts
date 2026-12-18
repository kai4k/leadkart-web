import { describe, expect, it } from 'vitest';
import { linkClassUses } from '../../../scripts/arch/check-no-link-class.mjs';

const lines = (src: string): number[] => linkClassUses(src).map((v) => v.line);

describe('check-no-link-class: what passes', () => {
	it('the link Button, and names that only contain "link"', () => {
		expect(lines('<Button variant="link" href="/x">Open</Button>')).toEqual([]);
		expect(lines('<a href="#main" class="skip-link">Skip</a>')).toEqual([]);
		expect(lines('<a class="linked-row" href="/x">x</a>')).toEqual([]);
	});
});

describe('check-no-link-class: what fails (`.link` has no CSS)', () => {
	it('class="link"', () => {
		expect(lines('<p>\n<a class="link" href="/x">Open</a>\n</p>')).toEqual([2]);
	});
	it('link among other classes', () => {
		expect(lines('<a class="body-sm link" href="/x">x</a>')).toEqual([1]);
		expect(lines("<a class='link muted' href='/x'>x</a>")).toEqual([1]);
	});
});
