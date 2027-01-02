/**
 * Notification preferences: one switch per category (on = it arrives), the sign-in safety notices locked on, and
 * the gateway speaking Go's `GET /notifications/preferences` and `PUT /notifications/preferences/{category}`.
 */
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('$app/paths', async () => ({
	resolve: (await import('../../helpers/kit-resolve.ts')).fillRoute
}));

const h = vi.hoisted(() => ({ items: [] as unknown[], mutate: vi.fn() }));
vi.mock('#lib/features/notifications/queries.ts', () => ({
	preferencesQuery: () => ({
		isPending: false,
		isError: false,
		error: null,
		get data() {
			return h.items;
		}
	}),
	preferenceMutation: () => ({ mutate: h.mutate, isPending: false, variables: undefined })
}));

import NotificationPreferences from '#lib/features/notifications/components/NotificationPreferences.svelte';
import {
	listNotificationPreferences,
	setNotificationPreference
} from '#lib/features/notifications/api.ts';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
	vi.unstubAllGlobals();
	vi.clearAllMocks();
});

function switches(canManage = true): HTMLButtonElement[] {
	h.items = [
		{ category: 'new_lead', muted: false, mutable: true },
		{ category: 'import_done', muted: true, mutable: true },
		{ category: 'account_security', muted: false, mutable: false },
		// a category this build does not know has no name to show: no row
		{ category: 'visit_due', muted: false, mutable: true }
	];
	target = document.body.appendChild(document.createElement('div'));
	component = mount(NotificationPreferences, { target, props: { canManage } });
	flushSync();
	return [...target.querySelectorAll<HTMLButtonElement>('[role="switch"]')];
}
const checked = (all: HTMLButtonElement[]) => all.map((s) => s.getAttribute('aria-checked'));

describe('the switches', () => {
	it('are on unless muted, and the safety notices are locked on', () => {
		const all = switches();
		expect(checked(all)).toEqual(['true', 'false', 'true']);
		expect(all.map((s) => s.disabled)).toEqual([false, false, true]);
	});

	it('turning one off mutes the category, turning one on unmutes it', () => {
		const [newLead, importDone] = switches();
		newLead!.click();
		expect(h.mutate).toHaveBeenLastCalledWith({ category: 'new_lead', muted: true });
		importDone!.click();
		expect(h.mutate).toHaveBeenLastCalledWith({ category: 'import_done', muted: false });
	});

	it('are read only for a caller who may not manage the inbox', () => {
		expect(switches(false).every((s) => s.disabled)).toBe(true);
	});
});

describe('the gateway', () => {
	it('reads every category and writes one', async () => {
		const items = [{ category: 'new_lead', muted: false, mutable: true }];
		const f = vi
			.fn()
			.mockResolvedValueOnce(
				new Response(JSON.stringify({ items }), {
					headers: { 'content-type': 'application/json' }
				})
			)
			.mockResolvedValueOnce(new Response(null, { status: 204 }));
		vi.stubGlobal('fetch', f);
		expect(await listNotificationPreferences()).toEqual(items);
		await setNotificationPreference('new_lead', true);
		const path = (i: number) => new URL(String(f.mock.calls[i]![0]), 'http://x').pathname;
		expect(path(0)).toBe('/api/v1/notifications/preferences');
		expect(path(1)).toBe('/api/v1/notifications/preferences/new_lead');
		const init = f.mock.calls[1]![1] as RequestInit;
		expect(init.method).toBe('PUT');
		expect(JSON.parse(String(init.body))).toEqual({ muted: true });
	});
});
