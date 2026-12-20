/**
 * What the Approvals app's Permissions section reads first on the server (`#lib/api/first-screen.ts`): the list of the
 * box its route names, the list pane's one page. Only the approver queue takes a sort and filters.
 */
import {
	requestListParams,
	REQUEST_URL_FILTERS
} from '#lib/components/data/request-list-config.ts';
import { seedList, type FirstScreenContext, type Seed } from '#lib/api/first-screen.ts';
import { readListSort, readUrlFilters } from '#lib/hooks/index.ts';
import { PERMISSION_QUEUE_LIST } from './list-config';
import { permissionRequestsRead } from './queries';
import { PERMISSION_REQUEST_BOXES, type PermissionRequestBox } from './view-models';

export function permissionRequestsFirstScreen({
	url,
	params,
	via
}: FirstScreenContext<unknown, { box: PermissionRequestBox }>): Seed[] {
	const { role } = PERMISSION_REQUEST_BOXES[params.box];
	const { accept, sort } = PERMISSION_QUEUE_LIST;
	const query =
		role === 'approver'
			? requestListParams(
					readUrlFilters(REQUEST_URL_FILTERS, url.searchParams, {
						accept
					}),
					undefined,
					readListSort(sort, url.searchParams)
				)
			: {};
	return [seedList(permissionRequestsRead(role, via, query))];
}
