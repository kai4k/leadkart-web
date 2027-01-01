/**
 * MissingFieldsTray: the gaps of one incomplete record (workbook importer), each field with what it blocks, worded from
 * Go's codes. A tray, never an alarm: a gap that stops an action needs attention; gaps that block nothing are a quiet
 * note.
 */
import { type ComponentProps, createRawSnippet, flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import MissingFieldsTray from '#lib/components/feedback/MissingFieldsTray.svelte';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;

function render(props: ComponentProps<typeof MissingFieldsTray>) {
	target = document.body.appendChild(document.createElement('div'));
	component = mount(MissingFieldsTray, { target, props });
	flushSync();
}
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
});

const tray = () => target.querySelector<HTMLElement>('[data-slot="alert"]')!;

describe('MissingFieldsTray', () => {
	it('lists the fields with their reasons', () => {
		render({
			kind: 'product',
			gaps: [
				{ field: 'hsn_code', blocks: ['quoting', 'invoicing'] },
				{ field: 'dosage_form', blocks: [] }
			]
		});
		const rows = [...target.querySelectorAll('li')].map((li) =>
			li.textContent?.replace(/\s+/g, ' ').trim()
		);
		expect(rows).toEqual([
			'No HSN · blocks quoting and invoicing it',
			'No dosage form · blocks nothing'
		]);
	});

	it('needs attention when a gap stops an action, and is never an assertive alert', () => {
		render({ kind: 'customer', gaps: [{ field: 'phone', blocks: ['calling'] }] });
		expect(tray().dataset.tone).toBe('warning');
		expect(tray().getAttribute('role')).toBe('note');
	});

	it('is a quiet note when nothing is blocked', () => {
		render({ kind: 'company', gaps: [{ field: 'pan', blocks: [] }] });
		expect(tray().dataset.tone).toBe('info');
	});

	it('stays a quiet note when asked to, even if a gap blocks an action (a prospect still being worked)', () => {
		render({
			kind: 'customer',
			gaps: [{ field: 'state_code', blocks: ['quoting', 'invoicing'] }],
			quiet: true
		});
		expect(tray().dataset.tone).toBe('info');
	});

	it('carries the record’s own action to fill it', () => {
		render({
			kind: 'batch',
			gaps: [{ field: 'mrp', blocks: ['invoicing'] }],
			children: createRawSnippet(() => ({ render: () => '<button>Fill in</button>' }))
		});
		expect(target.querySelector('button')?.textContent).toBe('Fill in');
	});

	it('draws nothing for a complete record', () => {
		render({ kind: 'product', gaps: [] });
		expect(target.querySelector('[data-slot="alert"]')).toBeNull();
	});
});
