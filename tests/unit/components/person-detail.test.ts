/**
 * PersonDetail: a membership names its company; one the directory does not list says "Unknown company" and keeps
 * the id in a chip, never as its title (RW3-M7).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
vi.mock('#lib/features/operator/people/queries.ts', () => ({
	personDetailQuery: () => ({
		data: {
			id: U(1),
			email: 'asha@sunrisepharma.in',
			first_name: 'Asha',
			last_name: 'Rao',
			is_active: true,
			is_globally_suspended: false
		},
		isPending: false,
		isError: false,
		error: null
	}),
	personMembershipsQuery: () => ({
		isPending: false,
		data: {
			memberships: [
				{ membership_id: U(10), tenant_id: U(500), status: 'active' },
				{ membership_id: U(11), tenant_id: U(999), status: 'active' }
			]
		}
	}),
	liftGlobalSuspensionMutation: () => ({ isPending: false, mutate: vi.fn() })
}));
const tenants = vi.hoisted(() => () => ({
	data: {
		tenants: [
			{
				id: '00000000-0000-4000-8000-000000000500',
				slug: 'sunrise',
				display_name: 'Sunrise Pharma'
			}
		],
		truncated: true
	}
}));
vi.mock('#lib/features/operator/tenants/index.ts', () => ({ tenantsListQuery: tenants }));
vi.mock('#lib/features/operator/tenants', () => ({ tenantsListQuery: tenants }));
vi.mock('#lib/features/operator/scope/index.ts', async () => ({
	createEnterScope: () => ({ entering: null, start: () => true, dialog: { open: false } }),
	EnterScopeDialog: (await import('../stubs/Empty.svelte')).default
}));
vi.mock('#lib/features/operator/people/components/GlobalSuspendDialog.svelte', async () => ({
	default: (await import('../stubs/Empty.svelte')).default
}));
vi.mock('#lib/components/ui/index.ts', async (importOriginal) => {
	const empty = (await import('../stubs/Empty.svelte')).default;
	return {
		...(await importOriginal<Record<string, unknown>>()),
		CopyButton: empty,
		Tooltip: Object.fromEntries(['Root', 'Trigger', 'Content', 'Provider'].map((n) => [n, empty]))
	};
});
vi.mock('#lib/components/data/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	IdChip: (await import('../stubs/Empty.svelte')).default
}));

vi.mock('$app/state', () => ({
	page: { url: new URL('http://localhost/operator/persons'), state: {}, data: {} }
}));

import PersonDetail from '#lib/features/operator/people/components/PersonDetail.svelte';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	target = document.body.appendChild(document.createElement('div'));
	component = mount(PersonDetail, { target, props: { personId: U(1) } });
	flushSync();
});
afterEach(() => {
	if (component) unmount(component);
	target.remove();
	document.body.innerHTML = '';
});

describe('PersonDetail memberships', () => {
	it('names a listed company and says "Unknown company" for one the directory does not list', () => {
		const titles = [...document.querySelectorAll('li p.font-medium')].map((p) =>
			p.textContent?.trim()
		);
		expect(titles).toEqual(['Sunrise Pharma', 'Unknown company']);
		expect(document.body.textContent).not.toContain(U(999));
	});

	it('says the company list was cut short when it was and a company is unnamed (RW4-M2)', () => {
		expect(document.body.textContent).toContain('Some companies could not be named');
	});
});
