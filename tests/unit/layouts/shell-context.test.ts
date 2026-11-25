/**
 * The shell context: what a page tells the top bar. A factory with getter accessors (no class, no
 * module state), so two shells never share one.
 */
import { describe, expect, it, vi } from 'vitest';

type Place = { route: { id: string | null } };
type NavHandler = (n: { from: Place | null; to: Place | null }) => void;
const nav = vi.hoisted(() => ({ handler: null as unknown, beforeNavigate: vi.fn() }));
vi.mock('$app/navigation', () => ({
	// onNavigate runs only after every beforeNavigate passed: the mock stands for "the navigation went through"
	onNavigate: (fn: unknown) => {
		nav.handler = fn;
	},
	beforeNavigate: nav.beforeNavigate
}));

import { createShellContext, resetShellOnNavigate } from '#lib/layouts/shell-context.svelte.ts';

const at = (id: string): Place => ({ route: { id } });
/** a navigation that went through (no leave guard declined it) */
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

	it('the Look and feel dialog belongs to the shell: it starts closed and a route change leaves it alone', () => {
		const shell = createShellContext();
		resetShellOnNavigate(shell);
		expect(shell.lookAndFeelOpen).toBe(false);
		shell.setLookAndFeelOpen(true);
		shell.reset();
		navigate('/(app)/settings/roles', '/(app)/settings/roles/new');
		expect(shell.lookAndFeelOpen).toBe(true);
		shell.setLookAndFeelOpen(false);
		expect(shell.lookAndFeelOpen).toBe(false);
	});

	it('(c) a real route change resets: nothing leaks to the next page', () => {
		const shell = createShellContext();
		resetShellOnNavigate(shell);
		shell.setPrimaryAction(true);
		shell.setCrumbs([{ label: 'Sales exec' }]);
		navigate('/(app)/settings/roles', '/(app)/settings/roles/new');
		expect(shell.hasPrimaryAction).toBe(false);
		expect(shell.crumbs).toEqual([]);
	});

	it('(b) a same-route navigation (param or query change) does not wipe what the reused page set', () => {
		const shell = createShellContext();
		resetShellOnNavigate(shell);
		shell.setPrimaryAction(true);
		shell.setCrumbs([{ label: 'Sales exec' }]);
		navigate('/(app)/settings/roles/[id]', '/(app)/settings/roles/[id]');
		expect(shell.hasPrimaryAction).toBe(true);
		expect(shell.crumbs).toHaveLength(1);
	});

	it('(a) a cancelled navigation (a leave guard declines) keeps the page that stays: it listens in onNavigate, never beforeNavigate', () => {
		const shell = createShellContext();
		resetShellOnNavigate(shell);
		shell.setPrimaryAction(true);
		shell.setCrumbs([{ label: 'Sales exec' }]);
		// a declined navigation never reaches onNavigate, so the handler is simply not called
		expect(nav.beforeNavigate).not.toHaveBeenCalled();
		expect(shell.hasPrimaryAction).toBe(true);
		expect(shell.crumbs).toHaveLength(1);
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
