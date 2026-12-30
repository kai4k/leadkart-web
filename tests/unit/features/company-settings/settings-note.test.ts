/** The business rules form: the note that orders confirm with no money check, and the advance field. */
import { afterEach, describe, expect, it } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import CompanySettingsForm from '#lib/features/company-settings/components/CompanySettingsForm.svelte';
import { settingsFixture } from './company-settings-fixtures.ts';

let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.replaceChildren();
});

const NOTE = 'Orders will confirm with no money check.';

describe('CompanySettingsForm', () => {
	it('says orders confirm with no money check while there is no advance and no credit', () => {
		const settings = settingsFixture();
		settings.policy.credit.enabled = false;
		component = mount(CompanySettingsForm, {
			target: document.body,
			props: { settings, save: () => Promise.resolve(), can: () => true }
		});
		flushSync();
		expect(document.body.textContent).toContain(NOTE);
		expect(document.body.textContent).not.toContain('Advance percent');
		const credit = [...document.querySelectorAll<HTMLElement>('[role="switch"]')].find(
			(el) =>
				el.getAttribute('name') === 'credit.enabled' ||
				el.closest('label, div')?.textContent?.includes('Sell on credit')
		);
		credit!.click();
		flushSync();
		expect(document.body.textContent).not.toContain(NOTE);
	});
});
