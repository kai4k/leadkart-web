/**
 * Two-step sign-in on Security: what the account holds, new recovery codes and a replacement authenticator. Both
 * ask for a code first ("Confirm it's you"), and what Go answers once is shown once.
 */
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { QueryClient } from '@tanstack/svelte-query';
import { fake } from '../../support/fake/vitest.ts';
import {
	MeMfaResponse,
	MfaSecretResponse,
	RecoveryCodesResponse
} from '#lib/api/generated/contract/auth.ts';

const h = vi.hoisted(() => ({
	qc: undefined as unknown as QueryClient,
	status: undefined as unknown
}));
vi.mock('@tanstack/svelte-query', async (importOriginal) =>
	(await import('../helpers/real-mutations.svelte.ts')).withRealMutations(
		await importOriginal(),
		() => h.qc,
		{
			createQuery: () => ({ data: h.status, isPending: false, isError: false, error: null })
		},
		{ swallowRejections: true }
	)
);
vi.mock('$app/navigation', () => ({ beforeNavigate: vi.fn() }));
const auth = vi.hoisted(() => ({
	stepUp: vi.fn(),
	mfaStatus: vi.fn(),
	regenerateRecoveryCodes: vi.fn(),
	startAuthenticator: vi.fn(),
	confirmAuthenticator: vi.fn()
}));
vi.mock('#lib/features/auth/api.ts', () => auth);
vi.mock('#lib/features/auth/api', () => auth);
vi.mock('#lib/api/capabilities-refresh.ts', () => ({
	refreshCapabilities: vi.fn(() => Promise.resolve())
}));

import { createQueryClient } from '#lib/api/query-client.ts';
import { ApiError } from '#lib/api/api-errors.ts';
import { formatDate } from '#lib/utils/format.ts';
import TwoStepCard from '#lib/features/auth/components/TwoStepCard.svelte';
import en from '../../../src/lib/i18n/locales/en.json';
import { drained } from '../helpers/wait.ts';

const CONFIRMED = '2026-11-02T09:30:00Z';
const codes = Array.from({ length: 10 }, (_, i) => `aaaaa-bbbb${'234567abcd'[i]}`);

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;

beforeEach(() => {
	vi.clearAllMocks();
	auth.stepUp.mockResolvedValue(undefined);
	h.qc = createQueryClient();
	h.status = fake(MeMfaResponse, {
		required: true,
		enrolled: true,
		confirmed_at: CONFIRMED,
		recovery_codes_left: 7
	});
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});

const open = () => {
	component = mount(TwoStepCard, { target });
	flushSync();
};
const button = (name: string) =>
	[...document.querySelectorAll<HTMLButtonElement>('button')].find(
		(b) => b.textContent?.trim() === name
	);
const press = (name: string) => {
	button(name)!.click();
	flushSync();
};
const fill = (name: string, value: string) => {
	const el = document.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;
	el.value = value;
	el.dispatchEvent(new Event('input', { bubbles: true }));
	flushSync();
};
const submit = () => {
	document.querySelector<HTMLFormElement>('#two-step-form')!.requestSubmit();
	flushSync();
};
const field = (name: string) => document.querySelector(`input[name="${name}"]`);

describe('TwoStepCard', () => {
	it('TwoStepCard shows codes left and the set-up date', () => {
		open();
		expect(target.textContent).toContain(formatDate(CONFIRMED));
		expect(target.textContent).toContain('7 recovery codes left');
	});

	it('is not drawn for an account that neither needs nor has a second factor', () => {
		h.status = fake(MeMfaResponse, {
			required: false,
			enrolled: false,
			confirmed_at: null,
			recovery_codes_left: 0
		});
		open();
		expect(target.textContent?.trim()).toBe('');
	});

	it('New recovery codes asks a code first then shows ten', async () => {
		auth.regenerateRecoveryCodes.mockResolvedValue(
			fake(RecoveryCodesResponse, { recovery_codes: codes })
		);
		open();
		press(en.account.security.twoStep.newCodes);
		await vi.waitFor(() => expect(field('step_up_code')).not.toBeNull(), {
			timeout: 5000 // the first opening fetches the dialog's chunk
		});
		expect(auth.regenerateRecoveryCodes).not.toHaveBeenCalled();
		fill('step_up_code', '123456');
		submit();
		await vi.waitFor(() =>
			expect(document.querySelectorAll('ul[aria-label="Recovery codes"] li')).toHaveLength(10)
		);
		expect(auth.stepUp).toHaveBeenCalledWith('123456');
	});

	it('Replace authenticator: a code, then the new key, then its first code and new recovery codes', async () => {
		auth.startAuthenticator.mockResolvedValue(
			fake(MfaSecretResponse, {
				secret: 'JBSWY3DPEHPK3PXP',
				otpauth_uri: 'otpauth://totp/LeadKart:a@b.co?secret=JBSWY3DPEHPK3PXP'
			})
		);
		auth.confirmAuthenticator.mockResolvedValue(
			fake(RecoveryCodesResponse, { recovery_codes: codes })
		);
		open();
		press(en.account.security.twoStep.replace);
		await vi.waitFor(() => expect(field('step_up_code')).not.toBeNull());
		fill('step_up_code', '123456');
		submit();
		await vi.waitFor(() =>
			expect(document.querySelector('[data-testid="mfa-secret"]')).not.toBeNull()
		);
		fill('code', '654 321');
		submit();
		await vi.waitFor(() => expect(auth.confirmAuthenticator).toHaveBeenCalledWith('654321'));
		await vi.waitFor(() =>
			expect(document.querySelectorAll('ul[aria-label="Recovery codes"] li')).toHaveLength(10)
		);
	});

	it('a step-up lapsing at the new key shows only the code field, no error banner', async () => {
		auth.startAuthenticator.mockResolvedValue(
			fake(MfaSecretResponse, { secret: 'JBSWY3DPEHPK3PXP', otpauth_uri: 'otpauth://totp/x' })
		);
		auth.confirmAuthenticator.mockRejectedValue(
			ApiError.fromResponse(new Response(null, { status: 403 }), { error: 'step_up_required' })
		);
		open();
		press(en.account.security.twoStep.replace);
		await vi.waitFor(() => expect(field('step_up_code')).not.toBeNull(), { timeout: 5000 });
		fill('step_up_code', '123456');
		submit();
		await vi.waitFor(() => expect(field('code')).not.toBeNull());
		fill('code', '654321');
		submit();
		await vi.waitFor(() => expect(auth.confirmAuthenticator).toHaveBeenCalled());
		await drained();
		expect(field('step_up_code')).not.toBeNull();
		expect(document.querySelector('[role="alert"]')).toBeNull();
	});
});
