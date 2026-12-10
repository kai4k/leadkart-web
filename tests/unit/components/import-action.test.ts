/**
 * ImportAction: an app's way into its import page. One secondary link, the upload mark beside its label ("Import"
 * unless the app names what it brings in).
 */
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import ImportAction from '#lib/components/data/ImportAction.svelte';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;

function render(props: Record<string, unknown>) {
	target = document.body.appendChild(document.createElement('div'));
	component = mount(ImportAction as never, { target, props });
	flushSync();
}
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
});

describe('ImportAction', () => {
	it('is one link to the import page, labelled Import, with the upload mark', () => {
		render({ href: '/purchase/import/suppliers' });
		const links = target.querySelectorAll('a');
		expect(links).toHaveLength(1);
		expect(links[0]!.getAttribute('href')).toBe('/purchase/import/suppliers');
		expect(links[0]!.textContent?.trim()).toBe('Import');
		expect(links[0]!.querySelector('svg')).not.toBeNull();
	});

	it('takes the label an app names', () => {
		render({ href: '/settings/users/import', label: 'Import team' });
		expect(target.querySelector('a')!.textContent?.trim()).toBe('Import team');
	});
});
