/**
 * RW4-I1 / RW4-M6 / RW1-M11: what a tenant section form posts around a 409. It carries the version AND the values it
 * was loaded at; after a 409 it posts against the company the action re-read (its version and values together),
 * keeps that through a later failure, and draws the merged values with the moved fields marked. It never posts Go's
 * `current_version` over the stale form.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';

vi.mock('$app/forms', () => ({
	enhance: () => ({ destroy() {} }),
	applyAction: async () => {},
	deserialize: () => ({})
}));
vi.mock('$app/navigation', () => ({
	goto: async () => {},
	invalidate: async () => {},
	beforeNavigate: () => {}
}));
vi.mock('$app/state', () => ({ page: { data: { scopeContext: 'fp' }, form: null } }));
vi.mock('#lib/features/auth/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	session: { can: () => true }
}));

import TenantProfileForm from '#lib/features/tenant/components/TenantProfileForm.svelte';
import type { Tenant } from '#lib/features/tenant/types.ts';
import { reactiveProps } from '../helpers/reactive-props.svelte.ts';

const tenant = {
	id: '00000000-0000-4000-8000-000000000001',
	version: 3,
	slug: 'acme',
	legal_name: 'Acme Pharma',
	display_name: 'Acme',
	status: 'active',
	created_at: '2026-01-01T00:00:00Z',
	admin_address: {},
	password_policy: {
		min_length: 8,
		require_uppercase: true,
		require_lowercase: true,
		require_digit: true,
		require_symbol: true,
		max_failed_attempts: 5,
		lockout_minutes: 15
	}
} as Tenant;

// what the action answers on a 409 (`conflictAnswer` in settings/tenant/_actions.ts)
const conflict = {
	values: { legal_name: 'Acme Pharma Pvt Ltd', display_name: 'Acme Labs' },
	fieldKeys: { legal_name: 'pages.tenant.conflict.changedElsewhere' },
	fieldMessages: {},
	formErrorKey: 'errors.code.tenant_version_conflict',
	rebase: { version: 4, values: { legal_name: 'Acme Pharma Pvt Ltd', display_name: 'Acme' } }
};

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
let props: { tenant: Tenant; form?: Record<string, unknown> };
beforeEach(() => {
	target = document.body.appendChild(document.createElement('div'));
	props = reactiveProps<{ tenant: Tenant; form?: Record<string, unknown> }>({ tenant });
	component = mount(TenantProfileForm, { target, props });
	flushSync();
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
});

const posted = () => Object.fromEntries(new FormData(target.querySelector('form')!));
const field = (name: string) => target.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;

describe('a tenant section form around a 409', () => {
	it('posts the version and the values it was loaded at', () => {
		expect(posted()).toMatchObject({
			expected_version: '3',
			loaded_values: JSON.stringify({ legal_name: 'Acme Pharma', display_name: 'Acme' })
		});
	});

	it('after a 409 it shows the merged form, marks the field that moved, and posts against the re-read', () => {
		props.form = conflict;
		flushSync();
		expect(field('legal_name').value).toBe('Acme Pharma Pvt Ltd');
		expect(field('display_name').value).toBe('Acme Labs');
		expect(target.textContent).toContain('Someone else changed this while you were editing');
		expect(posted()).toMatchObject({
			expected_version: '4',
			loaded_values: JSON.stringify(conflict.rebase.values)
		});
	});

	it('keeps the rebase through a later failure that carries none (a 422 on another field)', () => {
		props.form = conflict;
		flushSync();
		props.form = {
			values: { legal_name: 'Acme Pharma Pvt Ltd', display_name: '' },
			fieldKeys: {},
			fieldMessages: { display_name: 'Enter a display name.' },
			formErrorKey: null
		};
		flushSync();
		expect(posted()).toMatchObject({ expected_version: '4' });
	});

	it('drops the rebase once a save goes through and the company is read again', () => {
		props.form = conflict;
		flushSync();
		props.form = { success: true };
		props.tenant = { ...tenant, version: 5, display_name: 'Acme Labs' };
		flushSync();
		expect(posted()).toMatchObject({ expected_version: '5' });
	});
});
