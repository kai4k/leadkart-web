/**
 * What the Approvals app's Permissions section reads first on the server (`#lib/api/first-screen.ts`): the list of the
 * box its route names, the list pane's one page.
 */
import { seedList, type FirstScreenContext, type Seed } from '#lib/api/first-screen.ts';
import { readListSort, readUrlFilters } from '#lib/hooks/index.ts';
import {
	permissionRequestSort,
	PERMISSION_REQUEST_URL_FILTERS,
	PERMISSION_REQUESTS_LIST
} from './list-config';
import { permissionRequestsRead } from './queries';
import { permissionRequestListParams, type PermissionRequestBox } from './view-models';

export function permissionRequestsFirstScreen({
	url,
	params,
	via
}: FirstScreenContext<unknown, { box: PermissionRequestBox }>): Seed[] {
	const filters = readUrlFilters(PERMISSION_REQUEST_URL_FILTERS, url.searchParams, {
		accept: PERMISSION_REQUESTS_LIST.accept
	});
	const sort = readListSort(permissionRequestSort(params.box), url.searchParams);
	const list = permissionRequestListParams(params.box, filters, undefined, sort);
	return [seedList(permissionRequestsRead(list, via))];
}
