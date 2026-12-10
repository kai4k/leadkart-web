/**
 * What the Approvals app's Email changes section reads first on the server (`#lib/api/first-screen.ts`): the list of
 * the box its route names, the list pane's one page.
 */
import { seedList, type FirstScreenContext, type Seed } from '#lib/api/first-screen.ts';
import { emailChangesRead } from './queries';
import { EMAIL_CHANGE_BOXES } from './view-models';

export function emailChangesFirstScreen({
	params,
	via
}: FirstScreenContext<unknown, { box: keyof typeof EMAIL_CHANGE_BOXES }>): Seed[] {
	return [seedList(emailChangesRead(EMAIL_CHANGE_BOXES[params.box].role, via))];
}
