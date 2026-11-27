/**
 * Design rule 2 (CLAUDE.md): every gap, padding and margin resolves to a token. The auth frame and the Home campus
 * carried hand-picked clamps and rem values (RW1-M8); this keeps them on tokens. A source read: a class or a
 * declaration is where the literal would come back.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(path, 'utf8');

/** An arbitrary Tailwind value with a length literal in it: `px-[clamp(1rem,3vw,3rem)]`, `max-w-[min(26rem,100%)]`. */
const ARBITRARY_LENGTH = /\b[\w-]+-\[[^\]]*\d(?:\.\d+)?(?:rem|px|svh|vw)[^\]]*\]/g;
/** A spacing declaration with a literal length: `gap: 0.375rem`, `padding-inline: 0.25rem 0.5rem`, `outline: 2.5px`. */
const SPACING_LITERAL =
	/^\s*(?:gap|row-gap|column-gap|padding(?:-[\w-]+)?|margin(?:-[\w-]+)?|outline(?:-width)?)\s*:[^;]*\b\d*\.?\d+(?:rem|px)\b[^;]*;/gm;

describe('spacing is tokens', () => {
	it.each(['src/lib/components/ui/AuthCard.svelte', 'src/lib/layouts/AuthShell.svelte'])(
		'%s has no hand-picked length in a class',
		(file) => {
			expect(read(file).match(ARBITRARY_LENGTH) ?? []).toEqual([]);
		}
	);

	it('the campus card spaces its pins, peek and legend with tokens, and caps the drawing with one', () => {
		const src = read('src/lib/features/home/components/CampusCard.svelte');
		expect(src.match(SPACING_LITERAL) ?? []).toEqual([]);
		expect(src).not.toMatch(/\d+svh/);
	});
});
