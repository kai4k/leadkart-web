/** The document-settings form state: what is sent, what is refused before Go, and how a conflict lands. */
import { describe, expect, it, vi } from 'vitest';
import { ConflictError, ValidationError } from '#lib/api/api-errors.ts';
import { createDocumentSettingsForm } from '#lib/features/company-settings/document-settings-form.svelte.ts';
import { reactiveProps } from '../../helpers/reactive-props.svelte.ts';
import { inRoot } from '../../hooks/root.svelte.ts';
import { documentSettingsFixture } from './company-settings-fixtures.ts';

function setup(save = vi.fn().mockResolvedValue(undefined)) {
	const props = reactiveProps({ settings: documentSettingsFixture() });
	const { value: form } = inRoot(() =>
		createDocumentSettingsForm({ settings: () => props.settings, save })
	);
	return { form, props, save };
}

describe('createDocumentSettingsForm', () => {
	it('replaces all fields against the loaded version; empty copy fields are left out', async () => {
		const { form, save } = setup();
		form.set('jurisdiction', '  Indore ');
		form.setCopy('invoice', 1, '');
		expect(await form.submit()).toBe(true);
		expect(save).toHaveBeenCalledWith(
			expect.objectContaining({
				expected_version: 2,
				jurisdiction: 'Indore',
				email: 'billing@sunrise.example',
				logo_file_id: '',
				copy_labels: expect.objectContaining({
					invoice: ['Original for Recipient'],
					'packing-slip': []
				})
			})
		);
		expect(form.dirty).toBe(false);
	});

	it('refuses a UPI QR without a UPI ID and a copy label over 40 characters', async () => {
		const { form, save } = setup();
		form.set('show_upi_qr', true);
		form.setCopy('invoice', 0, 'x'.repeat(41));
		expect(await form.submit()).toBe(false);
		expect(save).not.toHaveBeenCalled();
		expect(form.errors.upi_id).toBe('Enter the UPI ID to print a QR code.');
		expect(form.errors['copy_labels.invoice']).toBe('At most 40 characters for each copy.');
	});

	it('a version conflict says so and keeps what was typed', async () => {
		const save = vi
			.fn()
			.mockRejectedValue(new ConflictError('x', 't', 'document_settings_version_conflict'));
		const { form, props } = setup(save);
		form.set('declaration', 'True and correct.');
		expect(await form.submit()).toBe(false);
		// the conflict re-read brings what the other person saved
		props.settings = documentSettingsFixture({ version: 3, jurisdiction: 'Bhopal' });
		expect(form.banner).toMatch(/Someone else saved these settings/);
		expect(form.draft.declaration).toBe('True and correct.');
		expect(form.draft.jurisdiction).toBe('Bhopal');
	});

	it("puts Go's field refusals on the fields", async () => {
		const save = vi
			.fn()
			.mockRejectedValue(new ValidationError({ phone: 'invalid', website: 'invalid' }, 422));
		const { form } = setup(save);
		form.set('phone', '12');
		expect(await form.submit()).toBe(false);
		expect(form.errors.phone).toBe('Enter a 10-digit Indian mobile number.');
		expect(form.errors.website).toBe('Enter the full address, starting with http:// or https://.');
		expect(form.banner).toBeNull();
	});

	it('saves against the version the edits started from, so a newer save is a 409, not overwritten', async () => {
		let server = 2;
		const save = vi.fn((body: { expected_version: number }) =>
			body.expected_version === server
				? Promise.resolve()
				: Promise.reject(new ConflictError('x', 't', 'document_settings_version_conflict'))
		);
		const { form, props } = setup(save);
		form.set('declaration', 'True and correct.');
		// another admin saves; the window-focus refetch brings it in before this one saves
		server = 3;
		props.settings = documentSettingsFixture({ version: 3, jurisdiction: 'Bhopal' });
		expect(await form.submit()).toBe(false);
		expect(save.mock.calls[0]?.[0].expected_version).toBe(2);
		expect(form.banner).toMatch(/Someone else saved these settings/);
		// reviewed and saved again: now against what is on screen
		expect(await form.submit()).toBe(true);
		expect(save.mock.calls[1]?.[0].expected_version).toBe(3);
	});

	it.each([
		['edited back', (f: ReturnType<typeof setup>['form']) => f.set('jurisdiction', 'Indore')],
		['discarded', (f: ReturnType<typeof setup>['form']) => f.reset()]
	])('forgets the starting version once the edits are %s', async (_name, undo) => {
		const { form, props, save } = setup();
		props.settings = documentSettingsFixture({ jurisdiction: 'Indore' });
		form.set('jurisdiction', 'Pune');
		undo(form);
		props.settings = documentSettingsFixture({ version: 3, jurisdiction: 'Indore' });
		form.set('declaration', 'True and correct.');
		await form.submit();
		expect(save.mock.calls[0]?.[0].expected_version).toBe(3);
	});
});
