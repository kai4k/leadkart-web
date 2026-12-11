import type { Page } from '@playwright/test';

/**
 * The import wizard's Review table, in its own scroll box: is its header row whole in it, and how many body rows are
 * whole in it (the room a person has to read rows without scrolling the table). The team import and the workbook kinds
 * hold it to the same bar.
 */
export const reviewTable = (page: Page) =>
	page.locator('[data-slot="data-table-scroll"]').evaluate((box) => {
		const clip = box.getBoundingClientRect();
		const whole = (el: Element) => {
			const r = el.getBoundingClientRect();
			return r.height > 0 && r.top >= clip.top - 0.5 && r.bottom <= clip.bottom + 0.5;
		};
		const head = box.querySelector('thead tr');
		return {
			head: head !== null && whole(head),
			rows: [...box.querySelectorAll('tbody tr')].filter(whole).length
		};
	});
