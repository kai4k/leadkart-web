/**
 * RW1-I2: the advance asked is basis points under a percent advance and paise under a fixed one (Go
 * `commercepolicy/policy.go`). Mounted, the field reads in the unit of the mode the form holds, and it does not
 * apply (disabled) to an advance that takes no amount.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { settingsFixture } from './fixtures.ts';

vi.mock('$app/navigation', () => ({ beforeNavigate: vi.fn() }));

import CompanySettingsForm from '#lib/features/company-settings/components/CompanySettingsForm.svelte';

let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
});

function open(mode: string, value: number) {
	const settings = settingsFixture();
	settings.policy.payment.advance_mode = mode as never;
	settings.policy.payment.advance_value = value;
	const target = document.body.appendChild(document.createElement('div'));
	component = mount(CompanySettingsForm, {
		target,
		props: { settings, save: vi.fn(), can: () => true }
	});
	flushSync();
	const input = target.querySelector<HTMLInputElement>('input[name="payment.advance_value"]')!;
	// the prefix and suffix sit beside the input, in its own box
	return { input, text: input.parentElement!.textContent ?? '' };
}

describe('the advance asked, by its mode', () => {
	it('reads 2500 bps under a percent advance as 25 %', () => {
		const { input, text } = open('percent', 2500);
		expect(input.value).toBe('25');
		expect(text).toContain('%');
		expect(text).not.toContain('₹');
		expect(input.getAttribute('aria-valuemax')).toBe('100');
		expect(input.disabled).toBe(false);
	});

	it('reads 50,000 paise under a fixed advance as ₹500', () => {
		const { input, text } = open('fixed', 50_000);
		expect(input.value.replace(/,/g, '')).toMatch(/^500(\.00)?$/);
		expect(text).toContain('₹');
		expect(text).not.toContain('%');
	});

	it('does not apply to an advance that takes no amount', () => {
		expect(open('none', 0).input.disabled).toBe(true);
		unmount(component!);
		component = undefined;
		expect(open('any_amount', 0).input.disabled).toBe(true);
	});
});
