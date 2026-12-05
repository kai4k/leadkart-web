import { describe, expect, it } from 'vitest';
import { cn } from '#lib/utils/cn.ts';

describe('cn: the material utilities are one class group', () => {
	it('a later material replaces an earlier one', () => {
		expect(cn('material-milk rounded-xl', 'material-bar')).toBe('rounded-xl material-bar');
		expect(cn('material-glass p-2', 'material-milk')).toBe('p-2 material-milk');
		expect(cn('material-bar', 'material-glass')).toBe('material-glass');
	});
	it.each(['sheet', 'clay', 'clay-sm', 'pebble', 'tray', 'trough'])(
		'the solid material-%s is in the group too',
		(m) => {
			expect(cn('material-bar p-2', `material-${m}`)).toBe(`p-2 material-${m}`);
			expect(cn(`material-${m} p-2`, 'material-milk')).toBe('p-2 material-milk');
			expect(cn(`material-${m}`, 'bg-card')).toBe('bg-card');
		}
	);
	it('a material conflicts with bg-* in both directions', () => {
		expect(cn('bg-popover p-2', 'material-milk')).toBe('p-2 material-milk');
		expect(cn('material-milk p-2', 'bg-card')).toBe('p-2 bg-card');
	});
	it('does not touch unrelated or variant backgrounds', () => {
		expect(cn('material-milk', 'hover:bg-accent')).toBe('material-milk hover:bg-accent');
	});
});

describe('cn: background IMAGE utilities do not drop a material', () => {
	it.each([
		'bg-gradient-to-r',
		'bg-gradient-to-bl',
		'bg-linear-to-r',
		'bg-radial',
		'bg-conic-180',
		'bg-none',
		'bg-[url(/x.png)]'
	])('%s sits next to the material, in both orders', (img) => {
		expect(cn('material-milk', img)).toBe(`material-milk ${img}`);
		expect(cn(img, 'material-milk')).toBe(`${img} material-milk`);
	});
	it('a colour utility still replaces the material, and the other way round', () => {
		expect(cn('material-bar', 'bg-card')).toBe('bg-card');
		expect(cn('bg-gradient-to-r bg-card', 'material-bar')).toBe('bg-gradient-to-r material-bar');
	});
});

/**
 * tailwind-merge 3.6.0 -> 3.7.3, run over every pair of the class tokens in src (616 tokens): 65 pairs merge
 * differently, all one kind (below). 3.7.1's other change (a font size kept an earlier `leading-*`) was reverted in
 * 3.7.2, and stays so.
 */
describe('cn: the merges the components rely on', () => {
	it('a later axis spacing replaces an earlier logical side (3.7: padding-inline covers both sides)', () => {
		expect(cn('ps-3', 'px-4')).toBe('px-4');
		expect(cn('pe-10 py-2', 'px-3')).toBe('py-2 px-3');
		expect(cn('ms-auto', 'mx-2')).toBe('mx-2');
	});

	it('a later logical side still sits on an axis spacing (the room a field leaves for its icon)', () => {
		expect(cn('px-3 py-2', 'ps-10')).toBe('px-3 py-2 ps-10');
		expect(cn('px-3', 'appearance-none ps-3 pe-10')).toBe('px-3 appearance-none ps-3 pe-10');
		expect(cn('px-1.5 data-inset:ps-7', 'px-2')).toBe('data-inset:ps-7 px-2');
	});

	it('a font size still replaces an earlier line height, and a later one stays', () => {
		expect(cn('leading-none', 'text-lg')).toBe('text-lg');
		expect(cn('text-lg', 'leading-none')).toBe('text-lg leading-none');
	});
});
