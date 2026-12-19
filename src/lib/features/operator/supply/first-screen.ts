/**
 * What the Supply console's first screen reads on the server (`#lib/api/first-screen.ts`): the open list's first page
 * with the filters and sort its URL holds, under the same key the components read.
 */
import { seedList, seedQuery, type FirstScreenContext, type Seed } from '#lib/api/first-screen.ts';
import { canAny, P, type Capabilities } from '#lib/features/auth/index.ts';
import { readListSort, readUrlFilters } from '#lib/hooks/index.ts';
import {
	CATALOGUE_URL_ACCEPT,
	CATALOGUE_URL_FILTERS,
	CONTACT_URL_ACCEPT,
	CONTACT_URL_FILTERS,
	PILOT_URL_ACCEPT,
	PILOT_URL_FILTERS
} from './filter-fields';
import {
	SUPPLY_CATALOGUE_SORT,
	SUPPLY_CONTACTS_SORT,
	SUPPLY_PILOTS_SORT,
	SUPPLY_QUEUE_SORT,
	SUPPLY_UPLOADS_SORT
} from './list-config';
import { catalogueRead, contactsRead, pilotsRead, tiersRead, uploadsRead } from './queries';
import { catalogueListParams, contactListParams, pilotListParams } from './view-models';
import { canReadPilots, canReadTiers, type SupplyView } from './views';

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
	const may = (permission: string) =>
		canAny(data.capabilities, [permission], data.inTenantContext === true);
	if (view === 'catalogue') {
		if (!may(P.platformMarketplaceCatalogueManage)) return [];
		const picked = readUrlFilters(CATALOGUE_URL_FILTERS, url.searchParams, {
			accept: CATALOGUE_URL_ACCEPT
		});
		const order = readListSort(SUPPLY_CATALOGUE_SORT, url.searchParams);
		return [seedList(catalogueRead(catalogueListParams(picked, undefined, order), via))];
	}
	if (!may(P.platformUnverifiedContactsManage)) return [];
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

export function tiersFirstScreen({
	data,
	via
}: FirstScreenContext<{ capabilities?: Caps; inTenantContext?: boolean }>): Seed[] {
	const may = canReadTiers((...p) => canAny(data.capabilities, p, data.inTenantContext === true));
	return may ? [seedQuery(tiersRead(via))] : [];
}

export function pilotsFirstScreen({
	data,
	url,
	via
}: FirstScreenContext<{ capabilities?: Caps; inTenantContext?: boolean }>): Seed[] {
	const may = canReadPilots((...p) => canAny(data.capabilities, p, data.inTenantContext === true));
	const sort = readListSort(SUPPLY_PILOTS_SORT, url.searchParams);
	const picked = readUrlFilters(PILOT_URL_FILTERS, url.searchParams, { accept: PILOT_URL_ACCEPT });
	return may ? [seedList(pilotsRead(pilotListParams(picked, undefined, sort), via))] : [];
}
