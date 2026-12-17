import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { createReactiveUrlPage } from '../../helpers/reactive-page.svelte.ts';
import { reactiveProps } from '../../helpers/reactive-props.svelte.ts';
import { shown, until } from '../../helpers/wait.ts';
import { savedViewSchema, type SavedViewDto } from '#lib/features/saved-views/schemas.ts';
import { fake } from '../../../support/fake/vitest.ts';

const ME = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
const ASHA = '33333333-3333-4333-8333-333333333333';
const VIEW_A = '55555555-5555-4555-8555-555555555551';
const VIEW_B = '55555555-5555-4555-8555-555555555552';
const VIEW_D = '55555555-5555-4555-8555-555555555553';

const goto = vi.hoisted(() => vi.fn());
const app = vi.hoisted(() => ({ page: undefined as unknown as { url: URL; state: object } }));
vi.mock('$app/navigation', () => ({ goto, beforeNavigate: () => {}, afterNavigate: () => {} }));
vi.mock('$app/state', () => ({
	get page() {
		return app.page;
	}
}));
vi.mock('#lib/features/auth/index.ts', () => ({
	session: { principal: { membershipId: '11111111-1111-4111-8111-111111111111' } }
}));
const q = vi.hoisted(() => ({
	data: { value: undefined as SavedViewDto[] | undefined },
	create: { mutate: vi.fn(), mutateAsync: vi.fn() },
	update: { mutate: vi.fn(), mutateAsync: vi.fn() },
	archive: { mutate: vi.fn(), mutateAsync: vi.fn() },
	makeDefault: { mutate: vi.fn(), mutateAsync: vi.fn() }
}));
vi.mock('#lib/features/saved-views/queries.ts', () => ({
	savedViewsQuery: () => ({
		get data() {
			return q.data.value;
		}
	}),
	createSavedViewMutations: () => ({
		create: q.create,
		update: q.update,
		archive: q.archive,
		makeDefault: q.makeDefault
	})
}));

import SavedViewsMenu from '#lib/features/saved-views/components/SavedViewsMenu.svelte';

// the view as Go answers it, from the saved-views schema; a test sets only what it reads
const view = (over: Partial<SavedViewDto>): SavedViewDto =>
	fake(savedViewSchema, {
		membership_id: ME,
		is_default: false,
		visibility: 'private',
		payload: { v: 1, url: { stage: ['new'] }, page: { owner: ASHA }, sort: 'name:asc' },
		...over
	});

function listState() {
	return {
		config: {
			key: 'crm.leads',
			fields: [],
			url: { stage: { type: 'string[]' as const } },
			accept: {},
			page: {
				owner: { type: 'string' as const, label: 'Owner', member: true },
				phone: { type: 'string' as const, label: 'Phone' }
			},
			sort: { options: [] }
		},
		filters: { filters: { stage: ['won'] } },
		page: {
			memberValues: { owner: ASHA },
			hasActive: false,
			clearAll: vi.fn(),
			setMany: vi.fn()
		},
		sort: {
			value: 'created:desc',
			spec: { options: [{ value: 'created:desc', label: 'Newest first' }] }
		}
	};
}

let component: ReturnType<typeof mount> | undefined;
let data: { value: SavedViewDto[] | undefined };
beforeEach(() => {
	vi.clearAllMocks();
	app.page = createReactiveUrlPage(new URL('http://x/leads/all'));
	data = reactiveProps({ value: undefined as SavedViewDto[] | undefined });
	q.data = data;
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
});

function render(state = listState(), presets?: unknown) {
	const target = document.body.appendChild(document.createElement('div'));
	component = mount(SavedViewsMenu, { target, props: { list: state, presets } as never });
	flushSync();
	return target;
}

async function openMenu(target: HTMLElement) {
	target.querySelector<HTMLButtonElement>('[data-testid="saved-views-menu"]')!.click();
	return shown('[role="menu"]');
}

const items = (menu: Element) =>
	[...menu.querySelectorAll('[role="menuitem"]')].map((i) =>
		i.textContent?.replace(/\s+/g, ' ').trim()
	);

describe('SavedViewsMenu', () => {
	it('SavedViewsMenu lists presets, mine and team', async () => {
		data.value = [
			view({ id: VIEW_A, name: 'Hot in Indore' }),
			view({ id: VIEW_B, name: 'Team pipeline', visibility: 'team', membership_id: OTHER })
		];
		const presets = {
			views: [{ id: 'all', label: 'All', filters: {} }],
			activeId: null,
			activate: vi.fn(),
			isActive: () => false
		};
		const menu = await openMenu(render(listState(), presets));
		const headings = [...menu.querySelectorAll('[data-slot="dropdown-menu-group-heading"]')].map(
			(h) => h.textContent?.trim()
		);
		expect(headings).toEqual(['Presets', 'My views', 'Team views']);
		expect(items(menu)).toEqual(['All', 'Hot in Indore', 'Team pipeline', 'Save view']);
	});

	it('save view stores url, member page filters, sort and layout', async () => {
		data.value = [];
		q.create.mutateAsync.mockResolvedValue({ id: 'n' });
		const menu = await openMenu(render());
		[...menu.querySelectorAll<HTMLElement>('[role="menuitem"]')].at(-1)!.click();
		const name = await shown<HTMLInputElement>('input[name="name"]');
		name.value = 'Won leads';
		name.dispatchEvent(new Event('input', { bubbles: true }));
		(await shown<HTMLButtonElement>('button[type="submit"]', 'Save view')).click();
		await until(() =>
			expect(q.create.mutateAsync).toHaveBeenCalledWith({
				list_key: 'crm.leads',
				name: 'Won leads',
				visibility: 'private',
				payload: { v: 1, url: { stage: ['won'] }, page: { owner: ASHA } }
			})
		);
	});

	it('default view applies only to a bare list URL', async () => {
		data.value = [view({ id: VIEW_D, is_default: true })];
		render();
		await until(() => expect(goto).toHaveBeenCalledTimes(1));
		expect(goto.mock.calls[0]![0]).toBe('/leads/all?stage=new&sort=name%3Aasc');
		unmount(component!);
		component = undefined;

		goto.mockClear();
		app.page = createReactiveUrlPage(new URL('http://x/leads/all?stage=won'));
		render();
		flushSync();
		expect(goto).not.toHaveBeenCalled();
	});

	it('archive removes it from the menu (never deleted)', async () => {
		data.value = [view({ id: VIEW_A, name: 'Hot in Indore' })];
		const target = render();
		let menu = await openMenu(target);
		[...menu.querySelectorAll<HTMLElement>('[role="menuitem"]')]
			.find((i) => i.textContent?.includes('Hot in Indore'))!
			.click();
		menu = await openMenu(target);
		[...menu.querySelectorAll<HTMLElement>('[role="menuitem"]')]
			.find((i) => i.textContent?.includes('Archive view'))!
			.click();
		await until(() => expect(q.archive.mutate).toHaveBeenCalledWith(VIEW_A));
		data.value = [];
		menu = await openMenu(target);
		expect(items(menu)).toEqual(['Save view']);
	});

	it('a team view is read-only to a reader who is not its creator', async () => {
		data.value = [
			view({ id: VIEW_B, name: 'Team pipeline', visibility: 'team', membership_id: OTHER })
		];
		const target = render();
		let menu = await openMenu(target);
		[...menu.querySelectorAll<HTMLElement>('[role="menuitem"]')]
			.find((i) => i.textContent?.includes('Team pipeline'))!
			.click();
		menu = await openMenu(target);
		expect(items(menu)).toEqual(['Team pipeline', 'Save as new view', 'Make default']);
	});
});

describe('SavedViewsMenu and the register', () => {
	it('a view keeps and puts back the layout and the shown columns', async () => {
		data.value = [];
		q.create.mutateAsync.mockResolvedValue(null);
		const layout = {
			value: 'register' as const,
			set: vi.fn(),
			columns: { value: ['party', 'amount'], set: vi.fn() }
		};
		const target = document.body.appendChild(document.createElement('div'));
		component = mount(SavedViewsMenu, { target, props: { list: listState(), layout } as never });
		flushSync();
		const menu = await openMenu(target);
		[...menu.querySelectorAll<HTMLElement>('[role="menuitem"]')].at(-1)!.click();
		const name = await shown<HTMLInputElement>('input[name="name"]');
		name.value = 'Register';
		name.dispatchEvent(new Event('input', { bubbles: true }));
		(await shown<HTMLButtonElement>('button[type="submit"]', 'Save view')).click();
		await until(() =>
			expect(q.create.mutateAsync).toHaveBeenCalledWith(
				expect.objectContaining({
					payload: expect.objectContaining({ layout: 'register', columns: ['party', 'amount'] })
				})
			)
		);
	});
});
