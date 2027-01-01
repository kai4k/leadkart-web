/**
 * A role's edits are a draft: a background refetch (window focus, an invalidation) never overwrites what the person
 * changed, and when the saved role moves under the edits the pane says so and offers the saved version (RW3-I4).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import type { QueryClient } from '@tanstack/svelte-query';

type Role = ReturnType<typeof role>;
const h = vi.hoisted(() => ({
	qc: undefined as unknown as QueryClient,
	store: undefined as unknown as { role: Role },
	listFails: false
}));
function role(over: Partial<Record<string, unknown>> = {}) {
	// short ids ('r1') are what the assertions read: not held to Go's UUIDs; a root role's null parent is Go's answer, the input type is the optional string
	return fakeRole(
		{ id: 'r1', name: 'Area lead', hierarchy_level: 5, parent_role_id: undefined, ...over },
		{ lenient: true, include: [] }
	);
}
vi.mock('@tanstack/svelte-query', async (importOriginal) =>
	(await import('../helpers/real-mutations.svelte.ts')).withRealMutations(
		await importOriginal(),
		() => h.qc,
		{
			createQuery: (opts: () => { queryKey: readonly string[] }) => {
				const key = opts().queryKey;
				return {
					get data() {
						if (key[1] === 'list' && h.listFails) return undefined;
						return key[1] === 'list'
							? { roles: [role({ id: 'r9', name: 'Zonal head', hierarchy_level: 3 })] }
							: h.store.role;
					},
					isPending: false,
					get isError() {
						return key[1] === 'list' && h.listFails;
					},
					error: null
				};
			}
		},
		{ swallowRejections: true }
	)
);
vi.mock('$app/state', () => ({
	page: {
		url: new URL('http://localhost/'),
		state: {},
		data: { capabilities: { effective_permissions: ['identity.roles.update'] } }
	}
}));
vi.mock('#lib/components/ui/index.ts', async (importOriginal) => {
	const empty = (await import('../stubs/Empty.svelte')).default;
	return {
		...(await importOriginal<Record<string, unknown>>()),
		CopyButton: empty,
		Tooltip: Object.fromEntries(['Root', 'Trigger', 'Content', 'Provider'].map((n) => [n, empty]))
	};
});
import { reactiveProps } from '../helpers/reactive-props.svelte.ts';
import { createQueryClient } from '#lib/api/query-client.ts';
import RoleDetail from '#lib/features/roles/components/RoleDetail.svelte';
import { fakeRole } from '../../support/fake/vitest.ts';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;

beforeEach(() => {
	h.qc = createQueryClient();
	h.listFails = false;
	h.store = reactiveProps({ role: role() });
	target = document.body.appendChild(document.createElement('div'));
	component = mount(RoleDetail, { target, props: { roleId: 'r1' } });
	flushSync();
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});

const parent = () => document.querySelector<HTMLSelectElement>('select[name="parent_role_id"]')!;
const nameField = () => document.querySelector<HTMLInputElement>('input[name="name"]')!;
function choose(value: string) {
	parent().value = value;
	parent().dispatchEvent(new Event('change', { bubbles: true }));
	flushSync();
}
function type(value: string) {
	nameField().value = value;
	nameField().dispatchEvent(new Event('input', { bubbles: true }));
	flushSync();
}

describe('RoleDetail parent picker', () => {
	it('says the roles could not be read instead of offering none', () => {
		unmount(component!);
		h.listFails = true;
		component = mount(RoleDetail, { target, props: { roleId: 'r1' } });
		flushSync();
		expect(document.body.textContent).toContain('load roles');
		expect(parent()).toBeNull();
	});
});

describe('RoleDetail drafts', () => {
	it('a refetch with the same role keeps an unsaved parent and an unsaved name', () => {
		choose('r9');
		type('Area lead North');
		h.store.role = role();
		flushSync();
		expect(parent().value).toBe('r9');
		expect(nameField().value).toBe('Area lead North');
		expect(document.body.textContent).not.toContain('changed elsewhere');
	});

	it('the saved role moving under the edits is said, and the saved version can be taken', () => {
		choose('r9');
		type('Area lead North');
		h.store.role = role({ name: 'Area lead (renamed by someone)' });
		flushSync();
		expect(parent().value).toBe('r9');
		expect(nameField().value).toBe('Area lead North');
		expect(document.body.textContent).toContain('changed elsewhere');
		[...document.querySelectorAll('button')]
			.find((b) => b.textContent?.trim() === 'Show the saved version')!
			.click();
		flushSync();
		expect(parent().value).toBe('');
		expect(nameField().value).toBe('Area lead (renamed by someone)');
		expect(document.body.textContent).not.toContain('changed elsewhere');
	});

	it('untouched, a refetch shows straight through', () => {
		h.store.role = role({ name: 'Area lead (renamed)' });
		flushSync();
		expect(nameField().value).toBe('Area lead (renamed)');
	});
});
