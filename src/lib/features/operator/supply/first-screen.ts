/**
 * What the Supply console's first screen reads on the server (`#lib/api/first-screen.ts`): the open list's first page
 * with the filters and sort its URL holds, under the same key the components read.
 */
import { seedList, type FirstScreenContext, type Seed } from '#lib/api/first-screen.ts';
import { canAny, P, type Capabilities } from '#lib/features/auth/index.ts';
import { readListSort, readUrlFilters } from '#lib/hooks/index.ts';
import { CONTACT_URL_ACCEPT, CONTACT_URL_FILTERS } from './filter-fields';
import { SUPPLY_CONTACTS_SORT, SUPPLY_QUEUE_SORT, SUPPLY_UPLOADS_SORT } from './list-config';
import { contactsRead, uploadsRead } from './queries';
import { contactListParams } from './view-models';
import type { SupplyView } from './views';

type Caps = Capabilities | null | undefined;

export function supplyFirstScreen({
	data,
	url,
	params,
	via
}: FirstScreenContext<
	{ capabilities?: Caps; inTenantContext?: boolean },
	{ view: string }
>): Seed[] {
	const view = params.view as SupplyView;
	if (view === 'catalogue') return [];
	if (
		!canAny(data.capabilities, [P.platformUnverifiedContactsManage], data.inTenantContext === true)
	)
		return [];
	if (view === 'uploads') {
		const sort = readListSort(SUPPLY_UPLOADS_SORT, url.searchParams);
		return [seedList(uploadsRead(sort, via))];
	}
	const queue = view === 'queue';
	const filters = readUrlFilters(CONTACT_URL_FILTERS, url.searchParams, {
		accept: CONTACT_URL_ACCEPT
	});
	const sort = readListSort(queue ? SUPPLY_QUEUE_SORT : SUPPLY_CONTACTS_SORT, url.searchParams);
	return [seedList(contactsRead(contactListParams(view, filters, undefined, sort), via))];
}
