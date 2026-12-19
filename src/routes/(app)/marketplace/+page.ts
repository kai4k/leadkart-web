import { redirect } from '@sveltejs/kit';
import { canAny } from '#lib/features/auth/capabilities.ts';
import { firstMarketPath } from '#lib/features/marketplace/views.ts';
import type { PageLoad } from './$types';

/** `/marketplace` opens the first view the caller may read (a wallet-only role never lands on a refusal). */
export const load: PageLoad = async ({ parent }) => {
	const { capabilities, inTenantContext } = await parent();
	redirect(
		307,
		firstMarketPath((...p) => canAny(capabilities, p, inTenantContext === true))
	);
};
