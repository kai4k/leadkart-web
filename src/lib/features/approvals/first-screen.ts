/**
 * What the Approvals app's Discounts and Write-offs sections read first on the server (`#lib/api/first-screen.ts`):
 * the list of the box and kind the route names, the list pane's one page. The Permissions and Email changes sections
 * are their own features' (`permission-requests`, `email-change-requests`); the route picks by kind.
 */
import { seedList, type FirstScreenContext, type Seed } from '#lib/api/first-screen.ts';
import { approvalsRead } from './queries';
import { ORDER_APPROVAL_KINDS, type OrderApprovalKindPath } from './schemas';
import type { ApprovalsBox } from './view-models';

export function orderApprovalsFirstScreen({
	params,
	via
}: FirstScreenContext<unknown, { box: ApprovalsBox; kind: OrderApprovalKindPath }>): Seed[] {
	const box = params.box === 'queue' ? 'to_decide' : 'mine';
	return [seedList(approvalsRead(box, ORDER_APPROVAL_KINDS[params.kind], via))];
}
