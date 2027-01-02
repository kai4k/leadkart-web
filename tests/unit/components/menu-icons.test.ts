/**
 * A10 (plan G5): icons are all or none per menu group. A menu group is the run of items between separators or
 * inside one group element; a group that mixes iconned and plain items reads as ragged on glass.
 * Read from the source of every component that draws a menu item, so a new menu cannot slip in unnoticed.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sourceFiles } from '../helpers/source-files.ts';

const ITEM = /<(Dropdown|DropdownMenu)\.Item\b[\s\S]*?<\/\1\.Item>/g;
const BOUNDARY = /<\/?(?:Dropdown|DropdownMenu)\.(?:Menu|Content|Group|Separator)\b/;

/** The items of each group of one component: split at menu, separator and group boundaries. */
const groups = (src: string): string[][] =>
	src
		.split(BOUNDARY)
		.map((part) => [...part.matchAll(ITEM)].map((m) => m[0]))
		.filter((g) => g.length > 0);

const ragged = (src: string) =>
	groups(src).filter((g) => {
		const withIcon = g.filter((item) => /<Icon\b|<\w+Icon\b/.test(item)).length;
		return withIcon > 0 && withIcon < g.length;
	});

const MENUS = sourceFiles('src', { match: /\.svelte$/ }).filter(
	(file) => groups(readFileSync(file, 'utf8')).length > 0
);

describe('menu groups: icons all or none', () => {
	it('finds the menus', () => {
		expect(MENUS.length).toBeGreaterThan(5);
	});
	it.each(MENUS)('%s', (file) => {
		expect(ragged(readFileSync(file, 'utf8'))).toEqual([]);
	});
	it('the grouping reads a mixed group as mixed (self-test)', () => {
		const item = (inner: string) => `<Dropdown.Item>${inner}</Dropdown.Item>`;
		const mixed = item('<Icon icon={A} />a') + item('b');
		expect(ragged(`<Dropdown.Menu>${mixed}</Dropdown.Menu>`)).toHaveLength(1);
		const apart = `${item('<Icon icon={A} />a')}<Dropdown.Separator />${item('b')}`;
		expect(ragged(`<Dropdown.Menu>${apart}</Dropdown.Menu>`)).toEqual([]);
	});
});
