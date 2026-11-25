/**
 * The shell context: what a page tells the top bar. A factory with getter accessors (no class, no
 * module state), so two shells never share one.
 */
import { describe, expect, it } from 'vitest';
import { createShellContext } from '#lib/layouts/shell-context.svelte.ts';

describe('createShellContext', () => {
	it('starts with no primary action and no crumbs', () => {
		const shell = createShellContext();
		expect(shell.hasPrimaryAction).toBe(false);
		expect(shell.crumbs).toEqual([]);
	});

	it('setPrimaryAction flips the flag both ways', () => {
		const shell = createShellContext();
		shell.setPrimaryAction(true);
		expect(shell.hasPrimaryAction).toBe(true);
		shell.setPrimaryAction(false);
		expect(shell.hasPrimaryAction).toBe(false);
	});

	it('setCrumbs replaces the crumbs', () => {
		const shell = createShellContext();
		shell.setCrumbs([{ label: 'Roles', href: '/settings/roles' }, { label: 'Editor' }]);
		expect(shell.crumbs.map((c) => c.label)).toEqual(['Roles', 'Editor']);
		shell.setCrumbs([]);
		expect(shell.crumbs).toEqual([]);
	});

	it('two shells do not share state', () => {
		const a = createShellContext();
		const b = createShellContext();
		a.setPrimaryAction(true);
		a.setCrumbs([{ label: 'X' }]);
		expect(b.hasPrimaryAction).toBe(false);
		expect(b.crumbs).toEqual([]);
	});
});
