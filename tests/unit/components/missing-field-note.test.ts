/**
 * `MissingFieldNote` takes a write's error as it is (`error`): it says a 422 `missing_field` refusal, and renders
 * nothing for any other error or none, so a form passes its mutation's error without testing the subclass itself.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
vi.mock('$app/paths', async () => ({
	resolve: (await import('../helpers/kit-resolve.ts')).fillRoute
}));
import { ApiError } from '#lib/api/api-errors.ts';
import MissingFieldNote from '#lib/components/feedback/MissingFieldNote.svelte';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
});

function render(error: unknown) {
	target = document.body.appendChild(document.createElement('div'));
	component = mount(MissingFieldNote, {
		target,
		props: { error, caps: null, inTenantContext: false }
	});
	flushSync();
	return target.querySelector('[data-testid="missing-field"]');
}

const refusal = () =>
	ApiError.fromResponse(new Response(null, { status: 422 }), {
		error: 'missing_field',
		missing: {
			kind: 'product',
			record_id: '00000000-0000-4000-8000-000000000001',
			record_name: 'NEMOCIN 500 INJ',
			field: 'hsn_code',
			action: 'invoicing'
		}
	});

describe('MissingFieldNote error', () => {
	it('says a missing_field refusal', () => {
		expect(render(refusal())?.textContent).toContain('Add an HSN to NEMOCIN 500 INJ to invoice it');
	});

	it('renders nothing for another error, or none', () => {
		expect(render(new Error('offline'))).toBeNull();
		unmount(component!);
		component = undefined;
		expect(render(null)).toBeNull();
	});
});

// lane LN (BFF 5ac): a batch has no page of its own; a batch without a number leads to the medicines that hold one
describe('MissingFieldNote batch', () => {
	it('names the batch and leads a stock reader to the medicines with a batch missing the field', async () => {
		const { caps } = await import('../../support/go-personas.ts');
		target = document.body.appendChild(document.createElement('div'));
		component = mount(MissingFieldNote, {
			target,
			props: {
				error: ApiError.fromResponse(new Response(null, { status: 422 }), {
					error: 'missing_field',
					missing: {
						kind: 'batch',
						record_id: '00000000-0000-4000-8000-000000000002',
						record_name: 'B7',
						field: 'batch_number',
						action: 'invoicing'
					}
				}),
				caps: caps(['inventory.catalog.read']),
				inTenantContext: false
			}
		});
		flushSync();
		const link = target.querySelector<HTMLAnchorElement>('[data-testid="missing-field"] a');
		expect(link?.textContent?.trim()).toBe('Open the medicines');
		expect(link?.getAttribute('href')).toBe('/inventory/medicines?missing=batch.batch_number');
	});
});
