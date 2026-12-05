/**
 * PersonDetail: a membership names its company off the row (RW3-1); one Go did not name says "Unknown company" and
 * keeps the id in a chip, never as its title (RW3-M7).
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
				{
					membership_id: U(10),
					tenant_id: U(500),
					tenant_display_name: 'Sunrise Pharma',
					tenant_slug: 'sunrise',
					status: 'active'
				},
				{ membership_id: U(11), tenant_id: U(999), status: 'active' }
			]
		}
	}),
	liftGlobalSuspensionMutation: () => ({ isPending: false, mutate: vi.fn() }),
	personRecovery: {
		change: vi.fn(),
		reset: vi.fn(),
		detail: (id: string) => ['persons', 'detail', id],
		lists: () => []
	}
}));
vi.mock('#lib/features/account-recovery/queries.ts', () => ({
	changeEmailMutation: () => ({ isPending: false, mutateAsync: vi.fn(), reset: vi.fn() }),
	resetPasswordMutation: () => ({ isPending: false, mutateAsync: vi.fn(), reset: vi.fn() })
}));
vi.mock('#lib/features/operator/scope/index.ts', () => ({
	createEnterScope: () => ({ entering: null, start: () => true, dialog: { open: false } })
}));
vi.mock('#lib/features/operator/scope/app.ts', async () => ({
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
	it('names the company the row names (RW3-1) and says "Unknown company" for one Go did not name', () => {
		const titles = [...document.querySelectorAll('li p.font-medium')].map((p) =>
			p.textContent?.trim()
		);
		expect(titles).toEqual(['Sunrise Pharma', 'Unknown company']);
		expect(document.body.textContent).not.toContain(U(999));
		expect(document.body.textContent).toContain('sunrise');
	});

	it('offers "Open tenant" only for a company the row names, and reads no company directory', () => {
		const opens = [...document.querySelectorAll('button[aria-label^="Open tenant"]')].map((b) =>
			b.getAttribute('aria-label')
		);
		expect(opens).toEqual(['Open tenant Sunrise Pharma']);
		expect(document.body.textContent).not.toContain('Some companies could not be named');
	});
});
