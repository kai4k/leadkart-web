/**
 * The company profile names what it misses and what that blocks (Task 14: `TenantDto.missing_fields`), above every
 * section of the company's settings; a complete profile shows nothing extra.
 */
import { type ComponentProps, createRawSnippet, flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeTenant } from '../../support/fake/vitest.ts';

vi.mock('$app/state', async () => {
	const { createReactiveUrlPage } = await import('../helpers/reactive-page.svelte.ts');
	return { page: createReactiveUrlPage(new URL('http://localhost/settings/tenant/profile')) };
});
vi.mock('#lib/features/auth/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	session: { can: () => false, canAny: () => false }
}));
vi.mock('$app/paths', async () => ({
	resolve: (await import('../helpers/kit-resolve.ts')).fillRoute
}));

const { default: Layout } =
	await import('../../../src/routes/(app)/settings/tenant/+layout.svelte');

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
});

const children = createRawSnippet(() => ({ render: () => '<p>section</p>' }));
function open(missing: NonNullable<Parameters<typeof fakeTenant>[0]>['missing_fields']) {
	target = document.body.appendChild(document.createElement('div'));
	component = mount(Layout, {
		target,
		props: {
			// the layout reads only the tenant of its data
			data: { tenant: fakeTenant({ missing_fields: missing }) } as ComponentProps<
				typeof Layout
			>['data'],
			children
		}
	});
	flushSync();
}

describe('the company settings', () => {
	it('show the profile gaps and what they block', async () => {
		open([{ field: 'gstin', blocks: ['quoting', 'invoicing', 'purchasing'] }]);
		await vi.waitFor(() =>
			expect(target.querySelector('[data-testid="missing-fields"]')?.textContent).toContain('GSTIN')
		);
	});

	it('a complete profile shows no gaps', async () => {
		open([]);
		// a tray rendered by mistake would arrive by `import()`
		await vi.dynamicImportSettled();
		flushSync();
		expect(target.querySelector('[data-testid="missing-fields"]')).toBeNull();
		expect(target.textContent).toContain('section');
	});
});
