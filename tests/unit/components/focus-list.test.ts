import { afterEach, describe, expect, it } from 'vitest';
import { focusListRegion } from '#lib/components/data/focus-list.ts';

/**
 * Focus goes back to the list when the dialog that held it closes, whatever other dialog stays open on the page
 * (a detail sheet under 760 px is a dialog too).
 */
describe('focusListRegion', () => {
	afterEach(() => {
		document.body.innerHTML = '';
	});

	it('waits for the dialog that holds focus, not for every dialog', async () => {
		document.body.innerHTML = `
			<div role="dialog" id="detail">a detail sheet that stays open</div>
			<div data-roving-root id="rows"></div>
			<div role="dialog" id="mine"><button id="done">Done</button></div>`;
		document.getElementById('done')?.focus();
		const done = focusListRegion();
		// the dialog closes after the rule has started to wait
		await new Promise((r) => setTimeout(r, 100));
		document.getElementById('mine')?.remove();
		await done;
		expect(document.activeElement?.id).toBe('rows');
	});

	it('stops waiting when its signal aborts', async () => {
		document.body.innerHTML = `
			<div data-roving-root id="rows"></div>
			<div role="dialog" id="mine"><button id="done">Done</button></div>`;
		document.getElementById('done')?.focus();
		const ac = new AbortController();
		const done = focusListRegion(ac.signal);
		await new Promise((r) => setTimeout(r, 100));
		ac.abort();
		await done;
		expect(document.activeElement?.id).toBe('done');
	});
});
