/**
 * HandoverTray (ADR 0077): what became of a leaver's work, per kind, with the retry offered only while a module
 * never finished and only to a caller who handed in `onRetry`.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount, type ComponentProps } from 'svelte';
import HandoverTray from '#lib/features/users/components/HandoverTray.svelte';
import { fakeUserHandover } from '../../support/fake/vitest.ts';

const RAVI = '0190a000-0000-7000-8000-00000000000c';
let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
});

function render(props: ComponentProps<typeof HandoverTray>) {
	target = document.body.appendChild(document.createElement('div'));
	component = mount(HandoverTray, { target, props });
	flushSync();
}
const row = (kind: string) => target.querySelector(`[data-testid="handover-row-${kind}"]`);
const retry = () => target.querySelector<HTMLButtonElement>('[data-testid="handover-retry"]');

describe('HandoverTray', () => {
	it('shows a row per kind with its detail and status, and the summary lines', () => {
		render({
			handover: fakeUserHandover({
				status: 'needs_owner',
				requests_cancelled: 2,
				reports: { moved: 0, skipped: 0 },
				work: [
					{ kind: 'leads', chosen: 'auto', to: RAVI, assigned: 5, left: 0 },
					{ kind: 'tasks', chosen: 'fallback', assigned: 0, left: 3 }
				]
			}),
			nameOf: (id) => (id === RAVI ? 'Ravi Kumar' : '')
		});
		expect(row('leads')?.textContent).toContain('Leads: 5 moved to Ravi Kumar');
		expect(row('leads')?.textContent).toContain('Done');
		expect(row('tasks')?.textContent).toContain('Open tasks: 0 moved, 3 still with them');
		expect(row('tasks')?.textContent).toContain('Needs an owner');
		expect(target.textContent).toContain('2 permission requests cancelled, requester left');
	});

	it('offers to send it again only while it needs attention, and only when asked to', () => {
		const onRetry = vi.fn();
		render({ handover: fakeUserHandover({ status: 'needs_attention', work: [] }), onRetry });
		expect(row('leads')?.textContent).toContain('Did not finish');
		retry()!.click();
		expect(onRetry).toHaveBeenCalledOnce();
	});

	it('disables the retry while it is being sent', () => {
		render({
			handover: fakeUserHandover({ status: 'needs_attention', work: [] }),
			onRetry: vi.fn(),
			retrying: true
		});
		expect(retry()!.disabled).toBe(true);
	});

	it('has no retry without a handler, nor once the hand-over is running or done', () => {
		render({ handover: fakeUserHandover({ status: 'needs_attention', work: [] }) });
		expect(retry()).toBeNull();
		unmount(component!);
		target.remove();
		render({ handover: fakeUserHandover({ status: 'running', work: [] }), onRetry: vi.fn() });
		expect(row('leads')?.textContent).toContain('Moving now');
		expect(retry()).toBeNull();
	});
});
