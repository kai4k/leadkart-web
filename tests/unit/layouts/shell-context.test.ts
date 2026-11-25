/**
 * The shell context: what a page tells the top bar. A factory with getter accessors (no class, no
 * module state), so two shells never share one.
 */
import { describe, expect, it, vi } from 'vitest';

type NavHandler = (n: { from: { url: URL } | null; to: { url: URL } | null }) => void;
const nav = vi.hoisted(() => ({ handler: null as unknown }));
vi.mock('$app/navigation', () => ({
	beforeNavigate: (fn: unknown) => {
		nav.handler = fn;
	}
}));

import { createShellContext, resetShellOnNavigate } from '#lib/layouts/shell-context.svelte.ts';

const at = (path: string) => ({ url: new URL(`http://localhost${path}`) });
const navigate = (from: string, to: string) =>
	(nav.handler as NavHandler)({ from: at(from), to: at(to) });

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

	it('reset puts a page that said something back to a page that said nothing', () => {
		const shell = createShellContext();
		shell.setPrimaryAction(true);
		shell.setCrumbs([{ label: 'X' }]);
		shell.reset();
		expect(shell.hasPrimaryAction).toBe(false);
		expect(shell.crumbs).toEqual([]);
	});

	it('nothing leaks to the next page: a route change resets, a query change on the same page does not', () => {
		const shell = createShellContext();
		resetShellOnNavigate(shell);
		shell.setPrimaryAction(true);
		shell.setCrumbs([{ label: 'Sales exec' }]);
		navigate('/settings/roles', '/settings/roles');
		expect(shell.crumbs).toHaveLength(1);
		navigate('/settings/roles', '/settings/roles/new');
		expect(shell.hasPrimaryAction).toBe(false);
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
