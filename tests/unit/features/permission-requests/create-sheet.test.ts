/**
 * Request permission: the permission is picked (only what a request can be for), the duration defaults to 30 days and
 * stays within Go's bounds, the reason is required, and a created request is handed to the page by its id (a 204,
 * which names nothing, hands over nothing).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import type { QueryClient } from '@tanstack/svelte-query';

const h = vi.hoisted(() => ({ qc: undefined as unknown as QueryClient }));
vi.mock('@tanstack/svelte-query', async (importOriginal) =>
	(await import('../../helpers/real-mutations.svelte.ts')).withRealMutations(
		await importOriginal(),
		() => h.qc
	)
);
vi.mock('$app/navigation', () => ({ beforeNavigate: vi.fn(), invalidate: vi.fn() }));
vi.mock('#lib/api/capabilities-refresh.ts', () => ({ refreshCapabilities: vi.fn() }));
const gw = vi.hoisted(() => ({ createPermissionRequest: vi.fn() }));
vi.mock('#lib/features/permission-requests/api.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	...gw
}));
vi.mock('#lib/features/permission-requests/api', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	...gw
}));

import { ValidationError } from '#lib/api/api-errors.ts';
import { createQueryClient } from '#lib/api/query-client.ts';
import CreatePermissionRequestSheet from '#lib/features/permission-requests/components/CreatePermissionRequestSheet.svelte';
import { requestablePermissions } from '#lib/features/roles/permissions-catalogue.ts';

const REQUEST_ID = '00000000-0000-4000-8000-000000000a01';
const onOpenChange = vi.fn();
const onCreated = vi.fn();

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	vi.clearAllMocks();
	h.qc = createQueryClient();
	vi.spyOn(h.qc, 'invalidateQueries').mockResolvedValue(undefined);
	target = document.body.appendChild(document.createElement('div'));
	component = mount(CreatePermissionRequestSheet as never, {
		target,
		props: { open: true, onOpenChange, onCreated }
	});
	flushSync();
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});

const field = (name: string) =>
	document.querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(
		`[name="${name}"]`
	)!;
const fill = (name: string, value: string) => {
	const el = field(name);
	el.value = value;
	el.dispatchEvent(
		new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true })
	);
	flushSync();
};
const submit = () => {
	document.querySelector<HTMLFormElement>('#create-permission-request-form')!.requestSubmit();
	flushSync();
};
const PERMISSION = requestablePermissions()[0]!.name;

describe('the form', () => {
	it('offers only the permissions a request can be for', () => {
		const offered = [...(field('permission') as HTMLSelectElement).options]
			.map((o) => o.value)
			.filter(Boolean);
		expect(offered).toEqual(requestablePermissions().map((p) => p.name));
		expect(offered).not.toContain('tenant.admin');
	});

	it('says what the request is and where it goes', () => {
		expect(document.body.textContent).toContain('Request permission');
		expect(document.body.textContent).toContain('The request goes to your manager');
	});
});

describe('submitting', () => {
	it('sends the permission, 30 days by default and the reason; hands the new id to the page', async () => {
		gw.createPermissionRequest.mockResolvedValue({ request_id: REQUEST_ID });
		fill('permission', PERMISSION);
		fill('reason', 'Covering the Indore territory while Ravi is on leave');
		submit();
		await vi.waitFor(() => expect(gw.createPermissionRequest).toHaveBeenCalledTimes(1));
		expect(gw.createPermissionRequest.mock.calls[0]![0]).toEqual({
			permission: PERMISSION,
			duration_days: 30,
			reason: 'Covering the Indore territory while Ravi is on leave'
		});
		await vi.waitFor(() => expect(onCreated).toHaveBeenCalledWith(REQUEST_ID));
	});

	it('a 204 (nothing to open) is not handed over', async () => {
		gw.createPermissionRequest.mockResolvedValue(null);
		fill('permission', PERMISSION);
		fill('reason', 'Covering the Indore territory while Ravi is on leave');
		submit();
		await vi.waitFor(() => expect(gw.createPermissionRequest).toHaveBeenCalledTimes(1));
		await Promise.resolve();
		expect(onCreated).not.toHaveBeenCalled();
	});

	it('without a permission or a reason nothing is sent and each field says why', async () => {
		submit();
		await vi.waitFor(() =>
			expect(document.querySelector('[data-slot="field-error"]')).not.toBeNull()
		);
		expect(gw.createPermissionRequest).not.toHaveBeenCalled();
		expect(document.querySelectorAll('[data-slot="field-error"]').length).toBeGreaterThanOrEqual(2);
	});

	it('a duration beyond the bound is refused before Go is asked', async () => {
		fill('permission', PERMISSION);
		fill('reason', 'Covering the Indore territory while Ravi is on leave');
		const days = [...document.querySelectorAll<HTMLInputElement>('input')].find(
			(i) => i.getAttribute('inputmode') !== null && i.value === '30'
		)!;
		days.focus();
		days.value = '500';
		days.dispatchEvent(
			new InputEvent('input', { bubbles: true, inputType: 'insertText', data: '500' })
		);
		days.blur();
		flushSync();
		submit();
		await vi.waitFor(() =>
			expect(document.querySelector('[data-slot="field-error"]')).not.toBeNull()
		);
		expect(gw.createPermissionRequest).not.toHaveBeenCalled();
	});

	it('a refusal from Go stays on the sheet', async () => {
		gw.createPermissionRequest.mockRejectedValue(
			new ValidationError({ permission: 'unknown' }, 422)
		);
		fill('permission', PERMISSION);
		fill('reason', 'Covering the Indore territory while Ravi is on leave');
		submit();
		await vi.waitFor(() => expect(gw.createPermissionRequest).toHaveBeenCalledTimes(1));
		await Promise.resolve();
		expect(onCreated).not.toHaveBeenCalled();
		expect(document.querySelector('#create-permission-request-form')).not.toBeNull();
	});
});
