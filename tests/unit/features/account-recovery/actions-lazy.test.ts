import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';

// The two dialogs are fetched when first opened. A dialog whose chunk fails to arrive closes again (the toast says
// so), so its button works and the next click asks for it again: never a button that does nothing until a reload.
const h = vi.hoisted(() => ({ fail: 0, asked: { email: 0, reset: 0 }, toast: vi.fn() }));
vi.mock('svelte-sonner', () => ({ toast: { error: h.toast } }));
vi.mock('#lib/features/account-recovery/queries', () => ({
	changeEmailMutation: () => ({}),
	resetPasswordMutation: () => ({})
}));
vi.mock('#lib/features/account-recovery/lazy', () => ({
	loadResetPasswordDialog: () => {
		h.asked.reset++;
		return h.asked.reset <= h.fail
			? Promise.reject(new TypeError('Failed to fetch dynamically imported module'))
			: import('../../stubs/OpenedStub.svelte');
	}
}));
vi.mock('#lib/features/account-recovery/components/ChangeEmailDialog.svelte', async () => {
	h.asked.email++;
	if (h.asked.email <= h.fail) throw new TypeError('Failed to fetch dynamically imported module');
	return import('../../stubs/OpenedStub.svelte');
});

import AccountRecoveryActions from '#lib/features/account-recovery/components/AccountRecoveryActions.svelte';
import type { RecoveryTarget } from '#lib/features/account-recovery/types.ts';

let app: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (app) unmount(app);
	app = undefined;
	document.body.innerHTML = '';
	h.fail = 0;
	h.asked = { email: 0, reset: 0 };
	h.toast.mockReset();
});

const settle = async () => {
	for (let i = 0; i < 3; i++) await new Promise((resolve) => setTimeout(resolve, 0));
	flushSync();
};

function render(): HTMLElement {
	const target = document.body.appendChild(document.createElement('div'));
	app = mount(AccountRecoveryActions, {
		target,
		props: {
			target: {} as RecoveryTarget,
			id: 'm-1',
			name: 'Asha',
			email: 'asha@example.test'
		}
	});
	flushSync();
	return target;
}
const button = (target: HTMLElement, name: string) =>
	[...target.querySelectorAll('button')].find((b) => b.textContent?.includes(name));

describe('AccountRecoveryActions when a dialog fails to arrive', () => {
	it.each([
		['Reset password', 'reset'],
		['Change email', 'email']
	] as const)('%s closes again, and the next click asks for it again', async (label, which) => {
		h.fail = 1;
		const target = render();
		button(target, label)?.click();
		flushSync();
		await settle();
		expect(h.asked[which]).toBe(1);
		expect(h.toast).toHaveBeenCalledTimes(1);
		expect(target.querySelector('[data-testid="opened"]')).toBeNull();

		button(target, label)?.click();
		flushSync();
		await settle();
		expect(h.asked[which]).toBe(2);
		await vi.waitFor(() => expect(target.querySelector('[data-testid="opened"]')).not.toBeNull());
	});
});
