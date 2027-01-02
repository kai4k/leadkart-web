/** SavedViewsMenu: a view of a list Go can watch offers alerts to its owner; other lists do not. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import SavedViewsMenu from '#lib/features/saved-views/components/SavedViewsMenu.svelte';
import { SavedViewDto } from '#lib/api/generated/contract/saved-views.ts';
import { fake } from '../../../support/fake/vitest.ts';
import { createListState } from '#lib/hooks/use-list-state.svelte.ts';

const h = vi.hoisted(() => ({ view: {} as Record<string, unknown>, toggleAlerts: vi.fn() }));
vi.mock('#lib/features/auth/index.ts', () => ({ session: { capabilities: {} } }));
vi.mock('#lib/features/saved-views/service.svelte.ts', () => ({
	createSavedViews: () => ({ views: [h.view], current: h.view, toggleAlerts: h.toggleAlerts })
}));

let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
	h.toggleAlerts.mockReset();
});

const items = () => [...document.body.querySelectorAll<HTMLElement>('[role="menuitem"]')];
const item = (text: string) => items().find((i) => i.textContent?.trim() === text);

async function open(alertable: boolean, view: { alerts: boolean; mine?: boolean }) {
	h.view = fake(SavedViewDto, { name: 'Surat', mine: true, is_default: false, ...view });
	const list = createListState({
		key: 'k',
		fields: [],
		url: {},
		accept: {},
		sort: { options: [] },
		saved: alertable ? { alerts: true } : {}
	});
	component = mount(SavedViewsMenu, { target: document.body, props: { list } });
	flushSync();
	document.body
		.querySelector('[data-testid="saved-views-menu"]')!
		.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
	await vi.waitFor(() => expect(items().length).toBeGreaterThan(0));
}

describe('SavedViewsMenu alerts', () => {
	it('turns alerts on and off for the own view of an alertable list', async () => {
		await open(true, { alerts: false });
		item('Tell me about new matches')!.click();
		expect(h.toggleAlerts).toHaveBeenCalledOnce();
	});
	it('offers to stop when the view already alerts', async () => {
		await open(true, { alerts: true });
		expect(item('Stop telling me about new matches')).toBeDefined();
	});
	it('offers nothing on another list, or on a view someone else made', async () => {
		await open(false, { alerts: false });
		expect(item('Tell me about new matches')).toBeUndefined();
		unmount(component!);
		component = undefined;
		document.body.innerHTML = '';
		await open(true, { alerts: false, mine: false });
		expect(item('Tell me about new matches')).toBeUndefined();
	});
});
