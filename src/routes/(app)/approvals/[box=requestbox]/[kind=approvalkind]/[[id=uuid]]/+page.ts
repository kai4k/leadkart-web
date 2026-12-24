import { loadFirstScreen } from '#lib/api/first-screen.ts';
import { orderApprovalsFirstScreen } from '#lib/features/approvals/first-screen.ts';
import { emailChangesFirstScreen } from '#lib/features/email-change-requests/first-screen.ts';
import { permissionRequestsFirstScreen } from '#lib/features/permission-requests/first-screen.ts';
import { stockChangesFirstScreen } from '#lib/features/stock-changes/first-screen.ts';
import type { PageLoad } from './$types';

/** The Approvals app's first screen, read on the server: the open section's list (each feature's `first-screen.ts`). */
export const load: PageLoad = (event) =>
	loadFirstScreen(event, ({ params, ...ctx }) => {
		const { box, kind } = params;
		if (kind === 'permissions') return permissionRequestsFirstScreen({ ...ctx, params: { box } });
		if (kind === 'email-changes') return emailChangesFirstScreen({ ...ctx, params: { box } });
		if (kind === 'stock-changes') return stockChangesFirstScreen({ ...ctx, params: { box } });
		return orderApprovalsFirstScreen({ ...ctx, params: { box, kind } });
	});
