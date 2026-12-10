import { describe, expect, it } from 'vitest';
import { findPx, TOKEN_SOURCES } from '../../../scripts/arch/check-no-px.mjs';

/** Self-test of the no-px gate (owner rule, 2026-12-10): fixtures, not the repository. */
const FEATURE = 'src/lib/features/x/X.svelte';
const literals = (src: string, file = FEATURE) => findPx(file, src).map((h) => h.literal);

describe('check-no-px', () => {
	it.each([
		['<div class="h-[123px]"></div>', ['123px']],
		['<div class="min-h-[2.5px]"></div>', ['2.5px']],
		['<div class="@min-[760px]/app-frame:p-6"></div>', ['760px']],
		['<div class="[box-shadow:inset_3px_0_0_0_var(--ring)]"></div>', ['3px']],
		['<div class="translate-y-[calc(-50%_-_2px)]"></div>', ['2px']],
		['<div class="bottom-[-5px]"></div>', ['-5px']],
		['<div style="width: 360px;"></div>', ['360px']],
		['<div style:inline-size="12px"></div>', ['12px']],
		["const span = '@min-[1100px]/widgets:col-span-4';", ['1100px']],
		// the `//` of a URL is not a comment: what follows it on the line is still read
		["const href = 'https://example.com'; const w = '3px';", ['3px']],
		['<style>\n@container (max-width: 388px) { .a { color: red; } }\n</style>', ['388px']]
	])('finds the px in %j', (src, found) => {
		expect(literals(src)).toEqual(found);
	});

	it.each([
		'<div class="px-2 h-px w-[2.5rem] gap-(--space-fit-sm)"></div>',
		'<tr style="height: {height}px"></tr>',
		'const w = `${width}px`;',
		'<!-- a 12px label -->',
		'// the thumb clears the track by 2px',
		'/* the 1px edge */',
		'<div class="@min-pane-3/app-frame:p-6 ring-3"></div>'
	])('leaves %j alone (a token, a measured value, a comment)', (src) => {
		expect(literals(src)).toEqual([]);
	});

	it('reports the line of each literal', () => {
		expect(findPx(FEATURE, 'a\n<div class="h-[1px]"></div>\n\nb 4px')).toEqual([
			{ line: 2, literal: '1px' },
			{ line: 4, literal: '4px' }
		]);
	});

	it('does not read the token sources, the tests or the generated client', () => {
		for (const file of TOKEN_SOURCES) expect(findPx(file, '--x: 3px;')).toEqual([]);
		expect(findPx('src/lib/features/x/x.test.ts', "const a = '3px';")).toEqual([]);
		expect(findPx('src/lib/api/generated/x.ts', "const a = '3px';")).toEqual([]);
		expect(findPx('src/styles/utilities.css', '.a { inline-size: 3px; }')).toHaveLength(1);
	});
});
