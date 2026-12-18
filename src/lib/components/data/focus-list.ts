/**
 * Where focus goes when the control that held it is gone (a bulk bar that left with its selection, a confirm dialog
 * that closed itself): the list's own region, never <body> (WCAG 2.4.3). The one copy of the rule: the pane that owns
 * the bar swapping out (ListPane) and the bar's confirm dialog (BulkActionBar) both call it.
 *
 * A dialog that is still open (a result it shows, a close animation) gives focus back to its trigger when it closes, and
 * the trigger is the bar's button that is gone: so while focus is inside a dialog the rule waits for the dialogs to
 * close (the document is watched, nothing is polled), and then acts only if focus fell to <body>.
 * `signal` ends the wait (the pane went away).
 */
import { tick } from 'svelte';

const DIALOGS = '[role="dialog"], [role="alertdialog"]';
const frame = () => new Promise<void>((done) => requestAnimationFrame(() => done()));

const dialogsClosed = (signal?: AbortSignal) =>
	new Promise<void>((done) => {
		if (!document.querySelector(DIALOGS)) return done();
		const watch = new MutationObserver(() => {
			if (document.querySelector(DIALOGS)) return;
			watch.disconnect();
			done();
		});
		watch.observe(document.body, { childList: true, subtree: true });
		signal?.addEventListener('abort', () => (watch.disconnect(), done()), { once: true });
	});

export async function focusListRegion(signal?: AbortSignal): Promise<void> {
	await tick();
	await frame();
	if (document.activeElement?.closest(DIALOGS)) {
		await dialogsClosed(signal);
		await frame();
	}
	if (signal?.aborted) return;
	const active = document.activeElement;
	if (active && active !== document.body) return;
	const region = document.querySelector<HTMLElement>(
		'[data-slot="data-table-scroll"], [data-roving-root]'
	);
	if (!region) return;
	if (!region.hasAttribute('tabindex')) region.tabIndex = -1;
	region.focus();
}
