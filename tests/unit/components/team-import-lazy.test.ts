/**
 * The team import's two pages load it in one lazy step: the page (the team kind) and the wizard it mounts are fetched
 * together as the page opens, and the page shows a loading state until both have arrived (never a blank page).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount, type Component } from 'svelte';

const h = vi.hoisted(() => {
	const asked: string[] = [];
	const release: Array<() => void> = [];
	// each chunk arrives only when the test releases it
	const arrives = <T>(name: string, value: T) =>
		new Promise<T>((resolve) => {
			asked.push(name);
			release.push(() => resolve(value));
		});
	return { asked, release, arrives };
});

vi.mock('#lib/features/users/import-app.ts', async () => {
	const { default: Page } = await import('./stubs/Arrived.svelte');
	return h.arrives('page', { TeamImport: Page });
});
vi.mock('#lib/features/imports/app.ts', async () => {
	const { default: Wizard } = await import('./stubs/Arrived.svelte');
	return h.arrives('wizard', { ImportWizard: Wizard });
});

import LazyPage from '#lib/components/layout/LazyPage.svelte';
import { loadImportWizard } from '#lib/features/imports/lazy.ts';
import { loadTeamImport } from '#lib/features/users/lazy.ts';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
	h.asked.length = 0;
	h.release.length = 0;
});

const settle = async () => {
	for (let i = 0; i < 5; i++) await Promise.resolve();
	await new Promise((resolve) => setTimeout(resolve, 0));
	flushSync();
};

describe('the team import page (loadTeamImport in a LazyPage)', () => {
	it('fetches the page and the wizard together, and says it is loading until both are here', async () => {
		target = document.body.appendChild(document.createElement('div'));
		component = mount(LazyPage, {
			target,
			props: {
				// the generic component mounts with its default props type: the page's own is narrower
				load: (() => loadTeamImport(loadImportWizard)) as unknown as () => Promise<{
					default: Component<Record<string, unknown>>;
				}>,
				props: { wizard: loadImportWizard },
				noun: 'the team import'
			}
		});
		flushSync();
		await settle();

		await vi.waitFor(() => expect([...h.asked].sort()).toEqual(['page', 'wizard']));
		flushSync();
		expect(target.querySelector('[role="status"]')?.textContent).toContain(
			'Loading the team import'
		);

		h.release.forEach((release) => release());
		await settle();
		await vi.waitFor(() =>
			expect(target.querySelector('[data-testid="lazy-stub"]')).not.toBeNull()
		);
		expect(target.querySelector('[role="status"]')).toBeNull();
	});
});
