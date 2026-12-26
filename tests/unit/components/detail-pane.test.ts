/**
 * DetailPane: the one shape of a record in a detail pane. Its footer is a reserved row at the end of the pane (the
 * body scrolls above it), never a sticky layer over the content, and a pane with no actions has no footer row.
 * Every detail pane uses it: nobody hand-writes the footer shell again (RW3-I7, RW2-I10).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createRawSnippet, flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import DetailPane from '#lib/components/layout/DetailPane.svelte';

const text = (html: string) => createRawSnippet(() => ({ render: () => html }));

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
function render(props: Record<string, unknown>) {
	target = document.body.appendChild(document.createElement('div'));
	component = mount(DetailPane as never, {
		target,
		props: { title: text('<span>Sunrise Pharma</span>'), children: text('<p>Body</p>'), ...props }
	});
	flushSync();
}
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
});

describe('DetailPane', () => {
	it('heads the pane with the name as its heading, the meta line and the badge', () => {
		render({ meta: text('<span>Order 1042</span>'), badge: text('<span>Paid</span>') });
		expect(target.querySelector('h2')?.textContent).toBe('Sunrise Pharma');
		expect(target.querySelector('header')?.textContent).toContain('Order 1042');
		expect(target.querySelector('header')?.textContent).toContain('Paid');
	});

	it('reserves the footer as its own row after the scrolling body, not a sticky layer', () => {
		render({ footer: text('<button>Approve</button>'), testId: 'x-detail' });
		const pane = target.querySelector<HTMLElement>('[data-testid="x-detail"]')!;
		const body = pane.querySelector<HTMLElement>('[data-part="body"]')!;
		const footer = pane.querySelector<HTMLElement>('[data-part="footer"]')!;
		expect(body.nextElementSibling).toBe(footer);
		expect(body.classList.contains('overflow-y-auto')).toBe(true);
		expect(footer.className).not.toMatch(/\bsticky\b|\bfixed\b|\babsolute\b/);
		expect(footer.querySelector('[data-slot="action-footer"]')?.textContent).toBe('Approve');
	});

	describe('the body as a keyboard stop (createScrollFocusStop: only while it scrolls and holds no control)', () => {
		const scroll = (scrolls: boolean) => {
			// jsdom has no layout: a 200px body in a 100px box scrolls, or does not
			vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(scrolls ? 200 : 50);
			vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(100);
		};
		afterEach(() => vi.restoreAllMocks());

		it('a read-only record taller than the pane is a named region and a tab stop (axe scrollable-region-focusable)', () => {
			scroll(true);
			render({});
			const body = target.querySelector<HTMLElement>('[data-part="body"]')!;
			expect(body.tabIndex).toBe(0);
			expect(body.getAttribute('role')).toBe('region');
			const label = document.getElementById(body.getAttribute('aria-labelledby')!);
			expect(label?.textContent).toBe('Sunrise Pharma');
		});

		it('a record that fits adds no tab stop', () => {
			scroll(false);
			render({});
			const body = target.querySelector<HTMLElement>('[data-part="body"]')!;
			expect(body.hasAttribute('tabindex')).toBe(false);
			expect(body.hasAttribute('role')).toBe(false);
			expect(body.hasAttribute('aria-labelledby')).toBe(false);
		});

		it('a scrolling record that holds a control is reached through the control, not a stop of its own', () => {
			scroll(true);
			render({ children: text('<button>Call</button>') });
			const body = target.querySelector<HTMLElement>('[data-part="body"]')!;
			expect(body.hasAttribute('tabindex')).toBe(false);
		});
	});

	it('has no footer row when no action is offered', () => {
		render({});
		expect(target.querySelector('[data-part="footer"]')).toBeNull();
	});

	it('a lone action holds the end edge without a spacer element', () => {
		const css = readFileSync('src/styles/layout.css', 'utf8');
		expect(css).toMatch(
			/\.form-footer\[data-stack='none'\]\[data-align='between'\]\s*>\s*:only-child\s*\{[^}]*margin-inline-start:\s*auto/
		);
	});
});

describe('detail panes use the one DetailPane', () => {
	const files = (dir: string): string[] =>
		readdirSync(dir).flatMap((name) => {
			const path = join(dir, name);
			return statSync(path).isDirectory() ? files(path) : path.endsWith('.svelte') ? [path] : [];
		});
	const features = files('src/lib/features');

	it('no feature hand-writes a sticky footer shell or an empty footer spacer', () => {
		const offenders = features.filter((f) => {
			const src = readFileSync(f, 'utf8');
			return /sticky bottom-0[^"]*"\s*>\s*<ActionFooter/.test(src) || /<span><\/span>/.test(src);
		});
		expect(offenders).toEqual([]);
	});

	/** The feature components a file imports and renders, by the import's own path. */
	const rendered = (file: string, src: string): string[] =>
		[...src.matchAll(/import (\w+) from '((?:\.|#lib\/)[^']*\.svelte)'/g)]
			.filter(([, name]) => new RegExp(`<${name}[\\s/>]`).test(src))
			.map(([, , from]) =>
				from!.startsWith('#lib/') ? join('src/lib', from!.slice(5)) : join(dirname(file), from!)
			)
			.filter((path) => features.includes(path));

	// itself, or through the components it renders (EmailChangeDetail -> CompanyEmailChange -> EmailChangePane)
	const isPane = (file: string, seen = new Set<string>()): boolean => {
		if (seen.has(file)) return false;
		seen.add(file);
		const src = readFileSync(file, 'utf8');
		return src.includes('<DetailPane') || rendered(file, src).some((part) => isPane(part, seen));
	};

	it('every *Detail.svelte is a DetailPane', () => {
		const panes = features.filter((f) => f.endsWith('Detail.svelte'));
		expect(panes.length).toBeGreaterThan(0);
		expect(panes.filter((f) => !isPane(f))).toEqual([]);
	});
});
