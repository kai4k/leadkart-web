import { redirect } from '@sveltejs/kit';
import { firstSupplyPath } from '#lib/features/operator/supply/operator-supply-screens.ts';
import { canAny } from '#lib/features/auth/capabilities.ts';
import type { PageLoad } from './$types';

/** `/supply` opens the first view the caller may read (a catalogue-only role never lands on a refusal). */
export const load: PageLoad = async ({ parent }) => {
	const { capabilities, inTenantContext } = await parent();
	redirect(
		307,
		firstSupplyPath((...p) => canAny(capabilities, p, inTenantContext === true))
	);
};
