import { redirect } from '@sveltejs/kit';
import { APPS, appHref } from '#lib/config/nav.ts';
import type { PageLoad } from './$types';

/** `/purchase` opens the first section the caller may read (a godown clerk lands on Orders, accounts on Bills). */
export const load: PageLoad = async ({ parent }) => {
	const { capabilities, inTenantContext } = await parent();
	const app = APPS.find((a) => a.key === 'purchase');
	redirect(307, app ? appHref(app, capabilities, inTenantContext === true) : '/home');
};
