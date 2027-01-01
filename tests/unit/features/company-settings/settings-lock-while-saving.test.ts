/** A save in flight locks the fields: what is typed then would be dropped when the answer lands. */
import { afterEach, describe, expect, it } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import CompanySettingsForm from '#lib/features/company-settings/components/CompanySettingsForm.svelte';
import DocumentSettingsForm from '#lib/features/company-settings/components/DocumentSettingsForm.svelte';
import { documentSettingsFixture, settingsFixture } from './company-settings-fixtures.ts';

let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.replaceChildren();
});

const never = () => new Promise<never>(() => {});
const save = () => {
	document.querySelector('form')!.requestSubmit();
	flushSync();
};

describe('a settings form while it saves', () => {
	it('business rules: no field can be changed', () => {
		const settings = settingsFixture();
		settings.policy.credit.enabled = false;
		component = mount(CompanySettingsForm, {
			target: document.body,
			props: { settings, save: never, can: () => true }
		});
		flushSync();
		const first = document.querySelector<HTMLElement>('[role="switch"]')!;
		first.click();
		flushSync();
		save();
		expect(first.matches(':disabled')).toBe(true);
	});

	it('document settings: no field can be changed', () => {
		component = mount(DocumentSettingsForm, {
			target: document.body,
			props: {
				settings: documentSettingsFixture(),
				accounts: [],
				canManage: true,
				ctx: 'x',
				save: never,
				upload: never
			}
		});
		flushSync();
		const field = document.querySelector('textarea')!;
		field.value = 'Goods once sold are not taken back';
		field.dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();
		save();
		expect(field.matches(':disabled')).toBe(true);
	});
});
