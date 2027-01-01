/**
 * LoadingState: the one loading block (QueryState pending, a lazy page, PagedList, the org tree, the inbox). A status
 * region whose words are real (visually hidden) text, over a skeleton; the caller may set its rhythm and inset.
 */
import { type ComponentProps, createRawSnippet, flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import LoadingState from '#lib/components/feedback/LoadingState.svelte';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
});

function render(props: ComponentProps<typeof LoadingState>) {
	target = document.body.appendChild(document.createElement('div'));
	component = mount(LoadingState, { target, props });
	flushSync();
	return target.querySelector('[role="status"]');
}

describe('LoadingState', () => {
	it('announces its label as real text over two skeleton bars, in the relaxed stack, with no aria-busy', () => {
		const status = render({ label: 'Loading members' });
		expect(status?.querySelector('.sr-only')?.textContent).toBe('Loading members');
		expect(status?.querySelectorAll('[data-slot="skeleton"]').length).toBe(2);
		expect(status?.classList.contains('stack')).toBe(true);
		expect(status?.classList.contains('stack-relaxed')).toBe(true);
		expect(status?.hasAttribute('aria-busy')).toBe(false);
	});

	it("takes the caller's rhythm and inset in place of the relaxed stack, and its own placeholder", () => {
		const bars = createRawSnippet(() => ({ render: () => '<p data-testid="bars">…</p>' }));
		const status = render({ label: 'Loading reminders', class: 'gap-1 p-3', children: bars });
		expect(status?.classList.contains('stack')).toBe(true);
		expect(status?.classList.contains('stack-relaxed')).toBe(false);
		expect(status?.classList.contains('gap-1')).toBe(true);
		expect(status?.classList.contains('p-3')).toBe(true);
		expect(status?.querySelector('[data-testid="bars"]')).not.toBeNull();
		expect(status?.querySelector('[data-slot="skeleton"]')).toBeNull();
	});
});
