/**
 * Review's GST warning (`UnratedGstTray`): its sentence is said through a live region that is on the page before the
 * company's rates arrive, so a screen reader hears it when it appears; the visible tray is a note beside the summary.
 */
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
	rates: { data: undefined as Array<{ rate_bps: number }> | undefined },
	enabled: [] as boolean[]
}));
vi.mock('#lib/features/inventory/index.ts', () => ({
	gstRatesQuery: (enabled: () => boolean) => {
		h.enabled.push(enabled());
		return h.rates;
	}
}));
import UnratedGstTray from '#lib/features/imports/components/UnratedGstTray.svelte';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;

function render(values: string[]) {
	target = document.body.appendChild(document.createElement('div'));
	component = mount(UnratedGstTray, { target, props: { values } });
	flushSync();
}
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
	h.rates = { data: undefined };
	h.enabled = [];
});

const live = () => target.querySelector('[aria-live="polite"]');
const tray = () => target.querySelector('[data-testid="import-unrated-gst"]');

describe('UnratedGstTray', () => {
	it('keeps an empty live region on the page while the rates are unread, and shows no tray', () => {
		render(['12']);
		expect(live()).not.toBeNull();
		expect(live()!.textContent?.trim()).toBe('');
		expect(tray()).toBeNull();
	});

	it('says the unrated percentages in the live region; the visible tray is a note, not a second live region', () => {
		h.rates = { data: [{ rate_bps: 1800 }] };
		render(['12', '18', '28']);
		expect(live()!.textContent).toContain('GST 12% and 28%');
		expect(tray()!.getAttribute('role')).toBe('note');
		expect(tray()!.textContent).toContain('GST 12% and 28%');
	});

	it('asks for the rates only when a row carries a GST %', () => {
		render([]);
		expect(h.enabled).toEqual([false]);
		expect(live()).not.toBeNull();
	});
});
