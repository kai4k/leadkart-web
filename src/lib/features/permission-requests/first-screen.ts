/**
 * What the Approvals app's Permissions section reads first on the server (`#lib/api/first-screen.ts`): the list of the
 * box its route names, the list pane's one page.
 */
import { seedList, type FirstScreenContext, type Seed } from '#lib/api/first-screen.ts';
import { permissionRequestsRead } from './queries';
import { PERMISSION_REQUEST_BOXES } from './view-models';

export function permissionRequestsFirstScreen({
	params,
	via
}: FirstScreenContext<unknown, { box: keyof typeof PERMISSION_REQUEST_BOXES }>): Seed[] {
	return [seedList(permissionRequestsRead(PERMISSION_REQUEST_BOXES[params.box].role, via))];
}
