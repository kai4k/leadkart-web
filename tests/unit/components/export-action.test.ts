/** ExportAction (W1 exports, Task 3): a permitted own-company caller's way to take a file out of a list. */
import { type ComponentProps, flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '#lib/api/api-errors.ts';
import { ImpersonationContextDto } from '#lib/api/generated/contract/capabilities.ts';
import ExportAction from '#lib/components/data/ExportAction.svelte';
import { P } from '#lib/features/auth/permissions.ts';
import { fake } from '../../support/fake/vitest.ts';
import { caps } from '../../support/go-personas.ts';

const toastMock = vi.hoisted(() => ({ error: vi.fn(), info: vi.fn() }));
vi.mock('svelte-sonner', () => ({ toast: toastMock }));
const save = vi.hoisted(() => vi.fn());
vi.mock('#lib/utils/save-file.ts', () => ({ saveFile: save }));

const access = { kind: 'all', permissions: [P.purchaseJobworkRead] } as const;
const held = () => caps([P.purchaseJobworkRead]);
const never = () => new Promise<{ id: string }>(() => {});
const op = 'POST /v1/purchase/job-work-challans/export' as const; // one Go refuses a session
const csv = { key: 'csv', label: 'CSV', format: 'csv' as const, op, request: never };
const xlsx = { key: 'xlsx', label: 'Excel', format: 'xlsx' as const, op, request: never };

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;

function render(props: Partial<ComponentProps<typeof ExportAction>> = {}) {
	target = document.body.appendChild(document.createElement('div'));
	component = mount(ExportAction, {
		target,
		props: { access, caps: held(), inTenantContext: false, files: [csv], ...props }
	});
	flushSync();
}
const button = () => target.querySelector('button');
const items = () => [...document.body.querySelectorAll<HTMLElement>('[role="menuitem"]')];
async function openMenu() {
	button()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
	await vi.waitFor(() => expect(items().length).toBeGreaterThan(0));
}

beforeEach(() => {
	toastMock.error.mockReset();
	save.mockReset();
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
});

describe('ExportAction', () => {
	it('renders nothing without the export permission', () => {
		render({ caps: caps([]) });
		expect(button()).toBeNull();
	});

	it('renders nothing inside an operator scope even with the permission', () => {
		render({ inTenantContext: true });
		expect(button()).toBeNull();
	});

	it('renders nothing during an impersonation session', () => {
		render({
			caps: { ...held(), impersonation: fake(ImpersonationContextDto, {}) }
		});
		expect(button()).toBeNull();
	});

	it('a refused ask toasts its copy and saves nothing', async () => {
		const refuse = () =>
			Promise.reject(
				ApiError.fromResponse(new Response(null, { status: 403 }), {
					error: 'impersonation_not_allowed'
				})
			);
		render({ files: [{ ...csv, request: refuse }] });
		button()!.click();
		await vi.waitFor(() =>
			expect(toastMock.error).toHaveBeenCalledWith('Not available during an impersonation session.')
		);
		expect(save).not.toHaveBeenCalled();
	});

	it('one file is a button, two are a menu named by format', async () => {
		const request = vi.fn(never);
		render({ files: [{ ...csv, request }] });
		expect(button()!.textContent?.trim()).toBe('Export');
		expect(button()!.getAttribute('aria-haspopup')).toBeNull();
		button()!.click();
		expect(request).toHaveBeenCalledOnce();
		unmount(component!);
		target.remove();

		render({ files: [csv, xlsx] });
		expect(button()!.getAttribute('aria-haspopup')).toBe('menu');
		await openMenu();
		expect(items().map((i) => i.textContent?.trim())).toEqual(['CSV', 'Excel']);
	});

	it('by keyboard: focus stays in the menu while a file is fetched, and Escape closes it', async () => {
		const chosen = vi.fn(never);
		render({ files: [{ ...csv, request: chosen }, xlsx] });
		button()!.focus(); // a keyboard user is on the button: Escape has to hand focus back
		await openMenu();
		await vi.waitFor(() => expect(document.activeElement).toBe(items()[0]));
		const press = (key: string) => {
			document.activeElement!.dispatchEvent(
				new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
			);
			flushSync();
		};
		press('Enter');
		await vi.waitFor(() => expect(items()[0]!.getAttribute('aria-busy')).toBe('true'));
		expect(chosen).toHaveBeenCalledOnce();
		expect(document.activeElement).toBe(items()[0]);
		press('Escape');
		await vi.waitFor(() => expect(items()).toEqual([]));
		await vi.waitFor(() => expect(document.activeElement).toBe(button()));
	});

	it('choosing Excel requests an xlsx export and marks it busy', async () => {
		const chosen = vi.fn(never);
		render({ files: [csv, { ...xlsx, request: chosen }] });
		await openMenu();
		items()[1]!.click();
		flushSync();
		expect(chosen).toHaveBeenCalledOnce();
		await vi.waitFor(() => expect(items()[1]!.getAttribute('aria-busy')).toBe('true'));
		expect(items()[0]!.getAttribute('aria-disabled')).toBe('true');
		expect(button()!.getAttribute('aria-busy')).toBe('true');
	});
});
