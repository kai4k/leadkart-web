/** Plan G7: the shape language. Read from the sources: capsule controls, no `glass` card surface, medium-weight item labels. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sourceFiles } from '../helpers/source-files.ts';

describe('shape language', () => {
	it('the misnamed Card surface="glass" is gone from src', () => {
		expect(readFileSync('src/lib/components/ui/card/card.svelte', 'utf8')).not.toMatch(/glass\s*:/);
		const hits = sourceFiles('src', { match: /\.(svelte|ts)$/, skipDir: ['generated'] }).filter(
			(f) => /surface=["']glass["']/.test(readFileSync(f, 'utf8'))
		);
		expect(hits).toEqual([]);
	});
	it('menu, select and command item labels are weight 500 on a rounded-lg item', () => {
		for (const f of [
			'dropdown-menu/dropdown-menu-item',
			'dropdown-menu/dropdown-menu-checkbox-item',
			'dropdown-menu/dropdown-menu-radio-item',
			'dropdown-menu/dropdown-menu-sub-trigger',
			'select/select-item',
			'command/command-item'
		]) {
			const s = readFileSync(`src/lib/components/ui/${f}.svelte`, 'utf8');
			expect(s, f).toContain('text-sm font-medium');
			expect(s, f).toContain('rounded-lg');
		}
	});
	it('the topbar and bulk bar controls are capsules; inputs stay rounded rectangles', () => {
		expect(readFileSync('src/lib/layouts/Topbar.svelte', 'utf8')).toContain('rounded-full');
		expect(readFileSync('src/lib/components/data/BulkActionBar.svelte', 'utf8')).toContain(
			'rounded-full'
		);
		// the input's shape lives in the one field surface (ui/field/field-surface.ts)
		expect(readFileSync('src/lib/components/ui/field/field-surface.ts', 'utf8')).toContain(
			'rounded-md'
		);
	});
});
