/** The company-settings form state: draft, checks, what is sent, and how Go's answers land. */
import { describe, expect, it, vi } from 'vitest';
import { ConflictError, ValidationError } from '#lib/api/api-errors.ts';
import { createSettingsForm } from '#lib/features/company-settings/settings-form.svelte.ts';
import { reactiveProps } from '../../helpers/reactive-props.svelte.ts';
import { inRoot } from '../../hooks/root.svelte.ts';
import { settingsFixture } from './company-settings-fixtures.ts';

function setup(save = vi.fn().mockResolvedValue(undefined)) {
	const props = reactiveProps({ settings: settingsFixture() });
	const { value: form } = inRoot(() =>
		createSettingsForm({ settings: () => props.settings, save })
	);
	return { form, props, save };
}

describe('createSettingsForm', () => {
	it('starts clean at the saved values', () => {
		const { form } = setup();
		expect(form.dirty).toBe(false);
		expect(form.value('pricing.discount_max_bps')).toBe(2000);
	});

	it('an edit makes it dirty and names the keys that moved', () => {
		const { form } = setup();
		form.set('pricing.discount_max_bps', 1500);
		expect(form.dirty).toBe(true);
		expect(form.keys).toEqual(['pricing.discount_max_bps']);
	});

	it('sends only the change, against the loaded version', async () => {
		const { form, save } = setup();
		form.set('pricing.discount_max_bps', 1500);
		expect(await form.submit()).toBe(true);
		expect(save).toHaveBeenCalledWith({
			expected_version: 3,
			changes: { pricing: { discount_max_bps: 1500 } }
		});
	});

	it('saves against the version the edits started from, so a newer save is a 409, not overwritten', async () => {
		let server = 3;
		const save = vi.fn((body: { expected_version: number }) =>
			body.expected_version === server
				? Promise.resolve()
				: Promise.reject(new ConflictError('x', 't', 'settings_version_conflict'))
		);
		const { form, props } = setup(save);
		form.set('pricing.discount_max_bps', 1500);
		server = 4;
		props.settings = settingsFixture({ version: 4 });
		expect(await form.submit()).toBe(false);
		expect(save.mock.calls[0]?.[0].expected_version).toBe(3);
		expect(await form.submit()).toBe(true);
		expect(save.mock.calls[1]?.[0].expected_version).toBe(4);
	});

	it('forgets the starting version once the edits are discarded', async () => {
		const { form, props, save } = setup();
		form.set('pricing.discount_max_bps', 1500);
		form.reset();
		props.settings = settingsFixture({ version: 4 });
		form.set('pricing.discount_max_bps', 1200);
		await form.submit();
		expect(save.mock.calls[0]?.[0].expected_version).toBe(4);
	});

	it('does not call Go for what it would refuse, and says which field', async () => {
		const { form, save } = setup();
		form.set('doc.credit_note_prefix', 'INV');
		expect(await form.submit()).toBe(false);
		expect(save).not.toHaveBeenCalled();
		expect(form.errors['doc.credit_note_prefix']).toMatch(/differs from the other one/);
	});

	it('a new advance mode asks its own value and sends it, even when the number is unchanged', async () => {
		const { form, props, save } = setup();
		const settings = settingsFixture();
		settings.policy.payment.advance_mode = 'percent';
		settings.policy.payment.advance_value = 500;
		props.settings = settings;
		form.set('payment.advance_mode', 'fixed');
		expect(form.value('payment.advance_value')).toBeNull();
		expect(await form.submit()).toBe(false);
		expect(form.errors['payment.advance_value']).toBe('Enter a value.');
		form.set('payment.advance_value', 500);
		expect(await form.submit()).toBe(true);
		expect(save).toHaveBeenCalledWith({
			expected_version: 3,
			changes: { payment: { advance_mode: 'fixed', advance_value: 500 } }
		});
	});

	it('leaving percent or fixed sends a zero value; going back restores the saved one', async () => {
		const { form, props, save } = setup();
		const settings = settingsFixture();
		settings.policy.payment.advance_mode = 'percent';
		settings.policy.payment.advance_value = 500;
		props.settings = settings;
		form.set('payment.advance_mode', 'none');
		expect(form.value('payment.advance_value')).toBe(0);
		form.set('payment.advance_mode', 'percent');
		expect(form.value('payment.advance_value')).toBe(500);
		expect(form.dirty).toBe(false);
		form.set('payment.advance_mode', 'any_amount');
		await form.submit();
		expect(save).toHaveBeenCalledWith({
			expected_version: 3,
			changes: { payment: { advance_mode: 'any_amount', advance_value: 0 } }
		});
	});

	it('a tax or document change needs a reason, and sends it trimmed', async () => {
		const { form, save } = setup();
		form.set('doc.invoice_prefix', 'LK');
		expect(form.needsReason).toBe(true);
		expect(await form.submit()).toBe(false);
		expect(form.errors.reason).toBe('Say why this changes: it goes on the record.');
		form.reason = '  New series for FY 2026-27 ';
		expect(await form.submit()).toBe(true);
		expect(save).toHaveBeenCalledWith({
			expected_version: 3,
			changes: { doc: { invoice_prefix: 'LK' } },
			reason: 'New series for FY 2026-27'
		});
	});

	it("puts Go's field refusals on the fields", async () => {
		const save = vi
			.fn()
			.mockRejectedValue(new ValidationError({ 'pricing.discount_max_bps': 'out_of_range' }, 422));
		const { form } = setup(save);
		form.set('pricing.discount_max_bps', 1500);
		await form.submit();
		expect(form.errors['pricing.discount_max_bps']).toBe('This is outside the allowed range.');
		expect(form.dirty).toBe(true);
	});

	it('a stale version keeps what was typed and says to review it', async () => {
		const save = vi.fn().mockRejectedValue(new ConflictError());
		const { form } = setup(save);
		form.set('pricing.discount_max_bps', 1500);
		await form.submit();
		expect(form.banner).toContain('changed since you opened them');
		expect(form.value('pricing.discount_max_bps')).toBe(1500);
	});

	it('another failure is one banner line', async () => {
		const save = vi.fn().mockRejectedValue(new Error('boom'));
		const { form } = setup(save);
		form.set('pricing.discount_enabled', false);
		await form.submit();
		expect(form.banner).toBe('Could not save the settings. Try again.');
	});

	it('a newer policy updates what was not touched and keeps what was', () => {
		const { form, props } = setup();
		form.set('pricing.discount_max_bps', 1500);
		const next = settingsFixture({ version: 4 });
		next.policy.credit.default_terms_days = 45;
		next.policy.pricing.discount_max_bps = 1000;
		props.settings = next;
		expect(form.value('pricing.discount_max_bps')).toBe(1500);
		expect(form.value('credit.default_terms_days')).toBe(45);
		expect(form.keys).toEqual(['pricing.discount_max_bps']);
	});

	it('after a save the form is clean on the answered policy and the reason is cleared', async () => {
		const { form, props } = setup();
		form.set('doc.invoice_prefix', 'LK');
		form.reason = 'New series';
		await form.submit();
		const answered = settingsFixture({ version: 4 });
		answered.policy.doc.invoice_prefix = 'LK';
		props.settings = answered;
		expect(form.dirty).toBe(false);
		expect(form.reason).toBe('');
	});
});
