/** The bulk approval's note is held to Go's limit (1000 bytes, not characters) before it is sent. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { shown } from '../helpers/wait.ts';

vi.mock('#lib/features/approvals/queries.ts', () => ({
	bulkApproveMutation: () => ({ mutateAsync: vi.fn() })
}));

import BulkApprove from '#lib/features/approvals/components/BulkApprove.svelte';
import { fakeApproval } from '../../support/fake/vitest.ts';

let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
});

describe('BulkApprove note', () => {
	it('refuses a Hindi note that is short in characters and over 1000 bytes', async () => {
		component = mount(BulkApprove, {
			target: document.body,
			props: { requests: [fakeApproval({})], onClose: vi.fn(), onApproved: vi.fn() }
		});
		await shown('[data-slot="alert-dialog-footer"] button', 'Approve');
		const note = document.querySelector<HTMLTextAreaElement>('textarea[name="reason"]')!;
		const approve = [
			...document.querySelectorAll<HTMLButtonElement>('[data-slot="alert-dialog-footer"] button')
		].find((b) => b.textContent?.trim() === 'Approve')!;
		note.value = 'म'.repeat(334);
		note.dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();
		expect(approve.disabled).toBe(true);
		expect(document.body.textContent).toContain('This is too long.');
	});
});
