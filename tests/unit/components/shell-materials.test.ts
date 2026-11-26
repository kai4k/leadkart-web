/**
 * G6: the shell is on materials, and what must stay opaque stays opaque (GD12). Read from the sources so the
 * classes are pinned without mounting the whole shell: the topbar, the dock and the tab bar are the bar
 * material, the desktop bulk bar is solid clay (never glass), the auth card is glass; the context banners, the sticky table header and the tooltip take none.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const src = (p: string) => readFileSync(p, 'utf8');
const classes = (s: string) => s.split(/[\s"'`{}()]+/);

describe('the shell on materials', () => {
	it('the topbar is material-bar, keeps its search label, and has no bg-card or border-b of its own', () => {
		const s = src('src/lib/layouts/Topbar.svelte');
		const header = /<header[\s\S]*?>/.exec(s)![0];
		expect(classes(header)).toContain('material-bar');
		expect(classes(header)).not.toContain('bg-card');
		expect(classes(header)).not.toContain('border-b');
		expect(s).toContain("aria-label={$_('shell.searchLabel')}");
		// the search trigger is a trough (the field material), a capsule, with no border of its own
		const search =
			/<button[^>]*shell\.searchLabel|<button[\s\S]*?aria-label=\{\$_\('shell\.searchLabel'\)\}/.exec(
				s
			)![0];
		expect(classes(search)).toContain('material-trough');
		expect(classes(search)).toContain('rounded-full');
		expect(classes(search)).not.toContain('border');
	});

	it('the dock and the phone tab bar are the bar material (glass), with no fill or border of their own (successor of the horizontal nav and sidebar material tests)', () => {
		const dock = src('src/lib/layouts/Dock.svelte');
		const nav = /<nav[\s\S]*?>/.exec(dock)![0];
		expect(classes(nav)).toContain('material-bar');
		expect(classes(nav)).not.toContain('bg-card');
		expect(classes(nav)).not.toContain('bg-sidebar');
		expect(classes(nav)).not.toContain('border-b');
		// the handle is clay (not a second blurred layer)
		expect(dock).toMatch(/data-dock-handle\s+class="material-clay-sm"/);
		const tabs = /<div[\s\S]*?data-shell="tabbar"[\s\S]*?>/.exec(
			src('src/lib/layouts/TabBar.svelte')
		)![0];
		expect(classes(tabs)).toContain('material-bar');
		// the pebbles carry the app colour, never a sidebar token
		expect(dock).not.toMatch(/sidebar/);
	});

	it('the sidebar and the horizontal nav are gone: nothing in the shell reads the sidebar tokens or the material', () => {
		for (const gone of ['Sidebar', 'HorizontalNav', 'NavItem'])
			expect(() => src(`src/lib/layouts/${gone}.svelte`), gone).toThrow();
		for (const f of ['AppShell', 'Topbar', 'Dock', 'TabBar', 'UserMenu', 'LookAndFeel'])
			expect(src(`src/lib/layouts/${f}.svelte`), f).not.toMatch(/material-sidebar|bg-sidebar/);
	});

	it('the desktop bulk bar is solid clay, never glass, and the auth card is an opaque sheet', () => {
		const bulk = src('src/lib/components/data/BulkActionBar.svelte');
		expect(bulk).toContain('material-clay');
		expect(bulk).not.toMatch(/material-(bar|glass)/);
		expect(bulk).toContain('role="status"');
		// the Split desk's sheet is opaque: glass is only the shell (bar, dock, one overlay)
		expect(src('src/lib/components/ui/AuthCard.svelte')).toContain(
			'lk-auth-card material-sheet rounded-sheet'
		);
		expect(src('src/lib/components/ui/AuthCard.svelte')).not.toContain('material-glass');
	});

	it('the tooltip is milk (spec 7.1: every overlay but the glass ones is milk)', () => {
		const tooltip = src('src/lib/components/ui/tooltip/tooltip-content.svelte');
		expect(tooltip).toContain('material-milk');
		expect(tooltip).not.toMatch(/material-(bar|glass|sidebar)/);
		expect(tooltip).not.toContain('bg-foreground');
	});

	it('the context banners, the sticky table header and typed toasts take no material (GD12)', () => {
		for (const p of [
			'src/lib/layouts/ContextBanner.svelte',
			'src/lib/layouts/TenantContextBanner.svelte',
			'src/lib/features/operator/impersonation/components/ImpersonationBanner.svelte',
			'src/lib/components/ui/table/table-header.svelte'
		])
			expect(src(p), p).not.toMatch(/material-(bar|glass|milk|sidebar)/);
		// the typed toast keeps its soft fill: the neutral toast is the only one the material is applied to
		expect(src('src/lib/components/ui/sonner/sonner.svelte')).toContain(
			'data-[type=default]:material-milk!'
		);
	});
});
