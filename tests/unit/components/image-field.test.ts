/** ImageField: the stored picture, the checks before an upload, and how a refused upload reads. */
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ImageField from '#lib/components/form/ImageField.svelte';
import { FileTooLargeError, ValidationError } from '#lib/api/api-errors.ts';

const RULE = 'Choose a PNG or JPEG of at most 1 MB.';

let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
});

const file = (name: string, type: string, size = 10) =>
	new File([new Uint8Array(size)], name, { type });

function setup(upload = vi.fn().mockResolvedValue('new-id'), value = '') {
	const onchange = vi.fn();
	const target = document.body.appendChild(document.createElement('div'));
	component = mount(ImageField, {
		target,
		props: {
			label: 'Logo',
			value,
			src: value ? '/open/files/old/content?ctx=c' : null,
			upload,
			onchange
		}
	});
	flushSync();
	const pick = (f: File) => {
		const input = target.querySelector<HTMLInputElement>('input[type="file"]')!;
		Object.defineProperty(input, 'files', { value: [f], configurable: true });
		input.dispatchEvent(new Event('change', { bubbles: true }));
		flushSync();
	};
	return { upload, onchange, pick, target };
}

describe('ImageField', () => {
	it('refuses a 2 MB file and a GIF before uploading', () => {
		const { upload, pick, target } = setup();
		pick(file('big.png', 'image/png', 2_000_000));
		expect(target.textContent).toContain(RULE);
		pick(file('a.gif', 'image/gif'));
		expect(target.textContent).toContain(RULE);
		expect(upload).not.toHaveBeenCalled();
	});

	it('uploads a picked PNG and hands back its id', async () => {
		const { onchange, pick } = setup();
		pick(file('a.png', 'image/png'));
		await vi.waitFor(() => expect(onchange).toHaveBeenCalledWith('new-id'));
	});

	it.each([
		[new FileTooLargeError(1_000_000), RULE],
		[new ValidationError({ file: 'unsupported_type' }, 422), RULE],
		[
			new ValidationError({ file: 'too_many_pixels' }, 422),
			'Choose a picture of at most 4096 pixels on each side.'
		]
	])('shows a refused upload on the field', async (error, copy) => {
		const { pick, onchange, target } = setup(vi.fn().mockRejectedValue(error));
		pick(file('a.png', 'image/png'));
		await vi.waitFor(() => expect(target.textContent).toContain(copy));
		expect(onchange).not.toHaveBeenCalled();
	});

	it('shows the stored picture and removes it by emptying the value', () => {
		const { onchange, target } = setup(undefined, 'old');
		expect(target.querySelector('img')?.getAttribute('src')).toBe('/open/files/old/content?ctx=c');
		const remove = [...target.querySelectorAll('button')].find(
			(b) => b.textContent?.trim() === 'Remove logo'
		)!;
		remove.click();
		expect(onchange).toHaveBeenCalledWith('');
	});
});
