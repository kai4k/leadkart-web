/**
 * The shell has ONE placement of the screen and ONE derivation of the dock's band (Pebble World, spec 6.1 and
 * Task 18): read from the sources, so a second rule or a hand-added number cannot creep back in.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/styles/theme/layouts.css', 'utf8');
const appShell = readFileSync('src/lib/layouts/AppShell.svelte', 'utf8');
const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '');
// whitespace-insensitive: prettier wraps a long calc() over lines
const code = stripComments(css).replace(/\s+/g, ' ').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')');

describe('layouts.css: one structure, one placement', () => {
	it('keeps none of the retired layout axes or the sidebar geometry', () => {
		for (const gone of [
			'data-layout',
			'data-nav-type',
			'data-content-width',
			'data-sidebar',
			"[data-shell='content']",
			"[data-shell='hnav']",
			'--shell-sidebar',
			'--sidebar-width',
			'--shell-content-start',
			'--shell-topbar-inset',
			'--customizer-width'
		])
			expect(code, gone).not.toContain(gone);
	});

	it('the dock waits to come up only where it can hide: auto-hide, or the short bottom dock', () => {
		const selectors = [
			...code.matchAll(/([^{}]+)\{\s*transition-delay:\s*var\(--dock-reveal-delay\)/g)
		].map((m) => m[1].trim());
		expect(selectors).toHaveLength(2);
		// a dock that never hides has nothing to reveal: no delay on its hover transitions
		for (const selector of selectors)
			expect(selector, selector).toMatch(/data-dock-autohide='on'|:not\(\[data-dock='side'\]\)/);
	});

	it('places the screen once: the bar band is its inset-block-start, the dock band its inset-block-end', () => {
		const rules = code.match(/\[data-shell='desk'\] > \[data-shell='screen'\]\s*\{[^}]*\}/g) ?? [];
		expect(rules).toHaveLength(1);
		expect(rules[0]).toMatch(/inset-block:\s*var\(--shell-bar-band\)\s+var\(--shell-dock-band\)/);
		expect(rules[0]).toMatch(/inset-inline:\s*var\(--shell-dock-lead\)\s+0/);
		// the one rule is the only place that mentions the screen
		expect(code.match(/data-shell='screen'/g)).toHaveLength(1);
	});

	it('the top bar band is the bar plus its inset (or the notch), and the side dock sits below it', () => {
		expect(code).toMatch(
			/--shell-bar-band:\s*calc\(max\(var\(--shell-pad\), var\(--safe-top\)\) \+ var\(--shell-bar\)\)/
		);
		expect(code).toMatch(/--dock-top:\s*calc\(var\(--shell-bar-band\)/);
	});

	it("the bottom dock's band is derived from the dock's own tokens: no hand-added length", () => {
		expect(code).toMatch(
			/--shell-dock-band-full:\s*calc\(var\(--dock-h\) \+ var\(--shell-gut-v\)\)/
		);
		const dockH = /--dock-h:\s*calc\(([^;]*)\);/.exec(code)![1];
		for (const part of [
			'--dock-bar-pad-top',
			'--dock-bar-pad-bottom',
			'--dock-item-pad-top',
			'--dock-item-pad-bottom',
			'--shell-dock-pebble',
			'--dock-item-gap',
			'--dock-label-line'
		])
			expect(dockH, part).toContain(`var(${part})`);
		expect(dockH).not.toMatch(/\d+(\.\d+)?rem/);
		// and the bar itself is that tall, so band and bar cannot drift apart
		expect(code).toMatch(/--dock-block-size:\s*var\(--dock-h\)/);
		expect(code).toMatch(/block-size:\s*var\(--dock-block-size\)/);
	});

	// Firefox only shows a regression here (it rounds to 1/60 px; Chromium and WebKit truncate and agree), and Firefox
	// runs on main only: this pin is the guard a pull request runs. The dock is placed at the length the screen's
	// edge reads and pulled back by its own size, so both edges are one snapped length; never at its gutter or inset
	// plus its size, two lengths snapped apart (shell-reflow 768 x 1024 side, 1280 x 573 and 1000 x 590 bottom).
	it("the dock's edge next to the screen comes from the screen's own length, pulled back by the dock's size", () => {
		const root = /:root \{[^}]*--dock-start:[^}]*\}/.exec(code)![0];
		// the bottom dock is centred by its auto margins and its own width: no inset at either end
		expect(root).toMatch(/--dock-start:\s*0rem;/);
		expect(root).toMatch(/--dock-bottom:\s*var\(--shell-dock-band-full\);/);
		expect(root).toMatch(/--dock-margin-block:\s*0rem calc\(-1 \* var\(--dock-h\)\);/);
		const side = /:root\[data-dock='side'\] \{[^}]*\}/.exec(code)![0];
		expect(side).toMatch(/--dock-start:\s*var\(--shell-dock-lead-full\);/);
		expect(side).toMatch(/--dock-margin-inline:\s*calc\(-1 \* var\(--shell-rail\)\) 0rem;/);
		expect(side).toMatch(/--dock-margin-block:\s*0rem;/);
		const dock = /\[data-shell='dock'\] \{[^}]*\}/.exec(code)![0];
		expect(dock).toMatch(/inset-inline:\s*var\(--dock-start\) var\(--dock-end\);/);
		expect(dock).toMatch(/inset-block:\s*var\(--dock-top\) var\(--dock-bottom\);/);
		expect(dock).toMatch(/margin-inline:\s*var\(--dock-margin-inline\);/);
		expect(dock).toMatch(/margin-block:\s*var\(--dock-margin-block\);/);
	});

	it("the tab bar's height is derived from its cell's own tokens: no hand-added length, and the bar reads the same tokens", () => {
		const tabH = /--tabbar-h:\s*calc\(([^;]*)\);/.exec(code)![1];
		for (const part of [
			'--tabbar-pad',
			'--tabbar-cell-pad',
			'--tabbar-cell-gap',
			'--tabbar-label-line',
			'--tabbar-pebble'
		])
			expect(tabH, part).toContain(`var(${part})`);
		expect(tabH).not.toMatch(/\d+(\.\d+)?(rem|px)/);
		expect(code).toMatch(/--tabbar-band:\s*calc\(var\(--tabbar-h\) \+ var\(--tabbar-bottom\)\)/);
		const bar = readFileSync('src/lib/layouts/TabBar.svelte', 'utf8');
		for (const use of ['gap-(--tabbar-cell-gap)', 'py-(--tabbar-cell-pad)', 'py-(--tabbar-pad)'])
			expect(bar, use).toContain(use);
		expect(bar).not.toMatch(/'flex min-w-max[^']*min-h-/); // a cell has no height of its own
	});

	it('New and the account entries are each defined once (the bars, the user menu and the More sheet share them)', () => {
		const read = (f: string) => readFileSync(`src/lib/layouts/${f}.svelte`, 'utf8');
		for (const bar of ['Topbar', 'TabBar']) {
			expect(read(bar), bar).toContain('<NewMenu');
			expect(read(bar), `${bar} has no create menu of its own`).not.toContain('Dropdown.Root');
		}
		for (const f of ['UserMenu', 'TabBar'])
			expect(read(f), f).toContain("from './account-entries.ts'");
		expect(read('UserMenu')).not.toContain('settings/account/security');
		expect(read('TabBar')).not.toContain('settings/account/security');
	});

	it('the phone is one container query on the desk, never a viewport media query', () => {
		const app = readFileSync('src/app.css', 'utf8');
		const phone = /@custom-variant phone \{([\s\S]*?)\n\}/.exec(app)![1];
		expect(phone).toContain('@container desk (width <= 40rem)');
		expect(phone).toContain('@container desk (width <= 47.5rem)');
		expect(phone).not.toMatch(/@media \((min|max)-width/);
	});

	it('the short screen (below the 1280 x 768 fit floor) is one container query on the desk in rem, never a phone', () => {
		const app = readFileSync('src/app.css', 'utf8');
		const short = /@custom-variant short \{([\s\S]*?)\n\}/.exec(app)![1];
		expect(short).toContain('@container desk (height < 48rem) and (width > 40rem)');
		expect(short).toContain('@container desk (height < 48rem) and (width > 47.5rem)');
		expect(short).not.toMatch(/\d+px/);
		// the fit chain lets go through it, in the one place the chain is written
		expect(code).toMatch(/\[data-app-fit\] \{\s*@variant short \{\s*display: block;/);
	});

	// a list app's fill region keeps filling a phone screen: only a `phone-natural` sheet's lets go there
	it('the phone release of a fill region is scoped to a phone-natural sheet', () => {
		const phone = [
			...code.matchAll(/([^{}]*)\{[^{}]*@variant phone \{[^{}]*container-type: normal/g)
		];
		expect(phone.map((m) => m[1]!.trim())).toEqual([
			"[data-app-fit='phone-natural'] [data-fit-fill]"
		]);
		// the bare region rule keeps its fill on a phone
		expect(code).not.toMatch(/\} \[data-fit-fill\] \{[^}]*@variant phone/);
	});

	it('a step written twice (a container query cannot read a variable) equals its token (review M-7)', () => {
		const tokens = readFileSync('src/styles/tokens.css', 'utf8');
		const token = (name: string) => new RegExp(`${name}:\\s*([\\d.]+rem);`).exec(tokens)![1];
		// the short screen's edge is the screen-fit floor
		const app = readFileSync('src/app.css', 'utf8');
		const short = /@custom-variant short \{([\s\S]*?)\n\}/.exec(app)![1];
		const edges = [...short.matchAll(/height < ([\d.]+rem)/g)].map((m) => m[1]);
		expect(edges).toHaveLength(2);
		for (const edge of edges) expect(edge).toBe(token('--screen-fit-floor'));
		// AppFrame's one-pane measure (its Sheet is JavaScript) is the two-pane container step
		const frame = readFileSync('src/lib/components/layout/AppFrame.svelte', 'utf8');
		expect(`${/ONE_PANE_BELOW_REM = ([\d.]+);/.exec(frame)![1]}rem`).toBe(
			token('--container-pane-2')
		);
	});

	it("a pinned dock keeps the handle's room inside the band (a control at the end is never covered)", () => {
		expect(code).toMatch(
			/--shell-dock-band-pinned:\s*calc\(var\(--shell-dock-band-full\) \+ var\(--dock-handle-h\) \+ var\(--shell-gut-v\)\)/
		);
		expect(code).toMatch(
			/--shell-dock-lead-pinned:\s*calc\(var\(--shell-dock-lead-full\) \+ var\(--shell-gut\) \+ var\(--dock-handle-w\)\)/
		);
		expect(code).toMatch(
			/\[data-dock-handle\]\[aria-pressed='true'\]\) > \*\s*\{\s*--shell-dock-band:\s*var\(--shell-dock-band-pinned\);\s*--shell-dock-lead:\s*var\(--shell-dock-lead-pinned\)/
		);
	});
});

describe('AppShell', () => {
	it('keeps exactly its children + banner interface', () => {
		expect(appShell).toContain('let { children, banner }: { children: Snippet; banner?: Snippet }');
	});

	it('is the desk: bar, the one screen (banners, main, footer), dock and tab bar, with no sidebar', () => {
		for (const part of [
			'data-shell="desk"',
			'<Topbar />',
			'data-shell="screen"',
			'data-shell="banners"',
			'id="main-content"',
			'<Footer />',
			'<Dock',
			'<TabBar'
		])
			expect(appShell, part).toContain(part);
		expect(appShell).not.toMatch(/Sidebar|HorizontalNav|ThemeCustomizer|data-shell="content"/);
	});
});
