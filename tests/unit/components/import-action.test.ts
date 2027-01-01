/**
 * ImportAction: an app's way into its import page. One secondary link, the upload mark beside its label ("Import"
 * unless the app names what it brings in). It guards itself by the import's nav entry (`canSee`): a caller who may
 * not see the import page gets nothing.
 */
import { type ComponentProps, flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import ImportAction from '#lib/components/data/ImportAction.svelte';
import { NAV_ROUTES } from '#lib/config/nav.ts';
import { P } from '#lib/features/auth/permissions.ts';
import { persona } from '../../support/go-personas.ts';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;

const capsWith = (...grants: string[]) => persona({ grants, rank: 10 });

type Props = ComponentProps<typeof ImportAction>;
function render(props: Pick<Props, 'href'> & Partial<Props>) {
	target = document.body.appendChild(document.createElement('div'));
	component = mount(ImportAction, {
		target,
		props: {
			route: NAV_ROUTES.purchaseImport,
			caps: capsWith(P.purchaseSuppliersImport),
			inTenantContext: false,
			...props
		}
	});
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
		render({
			href: '/settings/users/import',
			label: 'Import team',
			route: NAV_ROUTES.teamImport,
			caps: capsWith(P.identityUsersImport)
		});
		expect(target.querySelector('a')!.textContent?.trim()).toBe('Import team');
	});

	it('renders nothing for a caller who may not see the import page', () => {
		render({ href: '/purchase/import/suppliers', caps: capsWith(P.purchaseSuppliersRead) });
		expect(target.querySelector('a')).toBeNull();
	});

	it('reads the context: an operator scope sees only its own import entries', () => {
		render({
			href: '/operator/scope/members/import',
			route: NAV_ROUTES.scopeMembersImport,
			caps: persona({ isPlatform: true, grants: [P.platformUsersCreate] }),
			inTenantContext: true
		});
		expect(target.querySelector('a')).not.toBeNull();
		unmount(component!);
		render({
			href: '/operator/scope/members/import',
			route: NAV_ROUTES.scopeMembersImport,
			caps: persona({ isPlatform: true, grants: [P.platformUsersCreate] })
		});
		expect(target.querySelector('a')).toBeNull();
	});

	it("an own-company import is never offered inside a company's scope, not even to a super user", () => {
		const superUser = persona({ isPlatform: true, isSuperUser: true });
		render({
			href: '/inventory/import/medicines',
			route: NAV_ROUTES.inventoryImport,
			caps: superUser,
			inTenantContext: true
		});
		expect(target.querySelector('a')).toBeNull();
		unmount(component!);
		render({
			href: '/inventory/import/medicines',
			route: NAV_ROUTES.inventoryImport,
			caps: superUser
		});
		expect(target.querySelector('a')).not.toBeNull();
	});
});
