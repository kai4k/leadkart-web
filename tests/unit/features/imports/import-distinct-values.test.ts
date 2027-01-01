import { describe, expect, it } from 'vitest';
import { distinctValues, matchOf } from '#lib/features/imports/import-distinct-values.ts';

const column = (cells: string[]) => cells.map((c) => ['x', c]);

describe('distinctValues', () => {
	it('counts distinct values ignoring case and blanks, split on , and ;', () => {
		expect(distinctValues(column(['MR', 'mr; Area Manager', '']), 1, /[,;]/)).toEqual([
			{ value: 'MR', count: 2 },
			{ value: 'Area Manager', count: 1 }
		]);
	});

	it('without a split a cell is one value; ties sort by value', () => {
		expect(
			distinctValues(column(['  Zonal Manager ', 'MR, ASM', 'mr, asm', 'Zonal manager']), 1)
		).toEqual([
			{ value: 'MR, ASM', count: 2 },
			{ value: 'Zonal Manager', count: 2 }
		]);
	});

	it('a row shorter than the column counts as blank', () => {
		expect(distinctValues([['only']], 3)).toEqual([]);
	});
});

describe('matchOf', () => {
	it('reads a source value the way the draft keys it, and an empty target as unmatched', () => {
		const match = matchOf({ roles: { 'area manager': 'r1', mr: '' } });
		expect(match('roles', '  Area MANAGER ')).toBe('r1');
		expect(match('roles', 'MR')).toBeUndefined();
		expect(match('roles', 'Zonal Head')).toBeUndefined();
		expect(match('manager', 'Arjun')).toBeUndefined();
	});

	it('a value the maps never saw (a Review edit) is matched by a list label; a choice in the maps stands', () => {
		const sets: Parameters<typeof matchOf>[1] = [
			{
				key: 'roles',
				target: {
					kind: 'options' as const,
					options: () => [
						{ value: 'r1', label: 'Area Manager' },
						{ value: 'r2', label: 'MR' },
						// a label two roles share is the first's, as Values pre-fills
						{ value: 'r3', label: 'area manager' }
					]
				}
			},
			// @ts-expect-error a picker stub: matchOf never opens it
			{ key: 'manager', target: { kind: 'search' as const, picker: () => ({}) } }
		];
		const match = matchOf({ roles: { 'area mgr': 'r1', mr: '' } }, sets);
		expect(match('roles', '  area MANAGER ')).toBe('r1');
		expect(match('roles', 'Area Mgr')).toBe('r1');
		// the person chose Not matched for MR: the label does not override it
		expect(match('roles', 'mr')).toBeUndefined();
		expect(match('roles', 'Zonal Head')).toBeUndefined();
		expect(match('manager', 'Area Manager')).toBeUndefined();
	});
});
