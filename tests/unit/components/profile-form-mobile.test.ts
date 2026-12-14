/**
 * The member's own profile carries their mobile (lane OW): typed on the phone keypad, the number Go holds shown, and
 * the help text says why their own number assigns no customer (only an admin-set one does). A refusal of the number
 * (409 `mobile_taken`, or one that is no Indian mobile) is said on the field.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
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

import en from '#lib/i18n/locales/en.json';
import ProfileForm from '#lib/features/auth/components/ProfileForm.svelte';
import type { UserDto } from '#lib/features/auth/types.ts';
import { fakeMember } from '../../support/fake/vitest.ts';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
});

function render(profile: UserDto, form?: Record<string, unknown>) {
	target = document.body.appendChild(document.createElement('div'));
	component = mount(ProfileForm, { target, props: { profile, form: form as never } });
	flushSync();
	return target.querySelector<HTMLInputElement>('input[name="mobile"]')!;
}

describe('ProfileForm: the member’s own mobile', () => {
	it('shows the number Go holds, on the phone keypad, and says who sets the number customers follow', () => {
		const mobile = render(fakeMember({ mobile: '+919876500001' }) as UserDto);
		expect(mobile.type).toBe('tel');
		expect(mobile.value).toBe('+919876500001');
		expect(target.textContent).toContain('Your admin sets the number customers are assigned by.');
	});

	it('is empty when they have none', () => {
		const mobile = render(fakeMember({}) as UserDto);
		expect(mobile.value).toBe('');
	});

	it('a refused number is said on the field', () => {
		const mobile = render(fakeMember({}) as UserDto, {
			values: { mobile: '+919876500001' },
			fieldMessages: { mobile: 'mobile_taken' }
		});
		expect(mobile.value).toBe('+919876500001');
		expect(mobile.getAttribute('aria-invalid')).toBe('true');
		expect(target.textContent).toContain(en.form.errors.mobileTaken);
	});
});
