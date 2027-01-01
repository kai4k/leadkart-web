/**
 * An admin sets a member's mobile (lane OW): only an admin-set number assigns the customers imported for it. The
 * profile is a full replace, so the member's designation, department and status message travel as read; blank clears
 * the number. Go's refusals are said where they belong: another member's number on the field, a caller below the
 * Administrator tier in the banner (keyed on the code, never Go's text).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount, type ComponentProps } from 'svelte';
import type { QueryClient } from '@tanstack/svelte-query';

const h = vi.hoisted(() => ({ qc: undefined as unknown as QueryClient }));
vi.mock('@tanstack/svelte-query', async (importOriginal) =>
	(await import('../helpers/real-mutations.svelte.ts')).withRealMutations(
		await importOriginal(),
		() => h.qc
	)
);
vi.mock('$app/navigation', () => ({ beforeNavigate: vi.fn(), invalidate: vi.fn() }));
const gw = vi.hoisted(() => ({ updateMemberProfile: vi.fn() }));
vi.mock('#lib/features/users/api.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	...gw
}));
vi.mock('#lib/features/users/api', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	...gw
}));

import en from '#lib/i18n/locales/en.json';
import { ApiError } from '#lib/api/api-errors.ts';
import { createQueryClient } from '#lib/api/query-client.ts';
import MemberMobileDialog from '#lib/features/users/components/MemberMobileDialog.svelte';
import { fakeProfiledMember } from '../../support/profiled-member-fake.ts';

const ID = '00000000-0000-4000-8000-000000000001';
const member = (over: Record<string, unknown> = {}) =>
	fakeProfiledMember({
		membership_id: ID,
		first_name: 'Ravi',
		last_name: 'Kumar',
		designation: 'MR',
		department: 'Sales',
		status_message: 'On the road',
		...over
	});

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
const onOpenChange = vi.fn();
beforeEach(() => {
	vi.clearAllMocks();
	h.qc = createQueryClient();
	vi.spyOn(h.qc, 'invalidateQueries').mockResolvedValue(undefined);
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});

function render(over: Record<string, unknown> = {}) {
	const props: ComponentProps<typeof MemberMobileDialog> = {
		open: true,
		onOpenChange,
		member: member(over)
	};
	component = mount(MemberMobileDialog, { target, props });
	flushSync();
	return document.querySelector<HTMLInputElement>('input[name="mobile"]')!;
}
const type = (el: HTMLInputElement, value: string) => {
	el.value = value;
	el.dispatchEvent(new Event('input', { bubbles: true }));
	el.dispatchEvent(new FocusEvent('blur'));
	flushSync();
};
const submit = () => {
	document.querySelector<HTMLFormElement>('#member-mobile-form')!.requestSubmit();
	flushSync();
};

describe('MemberMobileDialog', () => {
	it('starts from the number the member has, on the phone keypad, and says what an admin-set number does', () => {
		const mobile = render({ mobile: '+919876500001' });
		expect(mobile.type).toBe('tel');
		expect(mobile.value).toBe('+919876500001');
		expect(document.body.textContent).toContain('Customers imported with this number');
	});

	it('sends the number tidied to +91, with the rest of the profile as read', async () => {
		gw.updateMemberProfile.mockResolvedValue(null);
		const mobile = render();
		type(mobile, '98765 00001');
		submit();
		await vi.waitFor(() => expect(gw.updateMemberProfile).toHaveBeenCalledTimes(1));
		expect(gw.updateMemberProfile).toHaveBeenCalledWith(ID, {
			designation: 'MR',
			department: 'Sales',
			status_message: 'On the road',
			mobile: '+919876500001'
		});
	});

	it('a blank number clears it', async () => {
		gw.updateMemberProfile.mockResolvedValue(null);
		const mobile = render({ mobile: '+919876500001' });
		type(mobile, '');
		submit();
		await vi.waitFor(() => expect(gw.updateMemberProfile).toHaveBeenCalledTimes(1));
		expect(gw.updateMemberProfile.mock.calls[0]![1]).toMatchObject({ mobile: '' });
	});

	it('a number that is no Indian mobile is refused on the field, before Go', async () => {
		const mobile = render();
		type(mobile, '12345');
		submit();
		await vi.waitFor(() => expect(mobile.getAttribute('aria-invalid')).toBe('true'));
		expect(gw.updateMemberProfile).not.toHaveBeenCalled();
	});

	it.each([
		[409, 'mobile_taken', { mobile: ['mobile_taken'] }, en.form.errors.mobileTaken],
		[403, 'admin_tier_required', undefined, en.errors.code.admin_tier_required]
	])('%i %s is said, never Go’s text', async (status, code, errors, line) => {
		gw.updateMemberProfile.mockRejectedValue(
			ApiError.fromResponse(new Response(null, { status }), {
				error: code,
				message: 'GO TEXT',
				...(errors ? { errors } : {})
			})
		);
		const mobile = render();
		type(mobile, '+919876500001');
		submit();
		await vi.waitFor(() => {
			flushSync();
			expect(document.body.textContent).toContain(line);
		});
		expect(document.body.textContent).not.toContain('GO TEXT');
	});
});
