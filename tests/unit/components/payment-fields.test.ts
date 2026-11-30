import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import PaymentFields from '#lib/components/form/PaymentFields.svelte';
import { reactiveProps } from '../helpers/reactive-props.svelte.ts';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;

afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
	document.body.innerHTML = '';
});

function render(extra: Record<string, unknown> = {}) {
	const props = reactiveProps({
		methods: ['upi', 'neft', 'cheque'],
		method: 'upi',
		reference: '',
		...extra
	});
	target = document.body.appendChild(document.createElement('div'));
	component = mount(PaymentFields as never, { target, props: props as never });
	flushSync();
	return props;
}

const select = () => target.querySelector<HTMLSelectElement>('select')!;

describe('PaymentFields', () => {
	it('offers the methods it is given, in order, and the reference under its own label', () => {
		render({ methods: ['upi', 'neft'], referenceLabel: 'Reference (UTR or transaction number)' });
		expect([...select().options].map((o) => o.value)).toEqual(['upi', 'neft']);
		expect(target.textContent).toContain('Reference (UTR or transaction number)');
	});

	it('a method the person picks is bound back and told to the form (the order hands a cheque to the register)', () => {
		const onMethodChange = vi.fn();
		const props = render({ onMethodChange });
		select().value = 'cheque';
		select().dispatchEvent(new Event('change', { bubbles: true }));
		flushSync();
		expect(props.method).toBe('cheque');
		expect(onMethodChange).toHaveBeenCalledWith('cheque');
	});

	it('says what a method means under the picker when the form has a word for it', () => {
		render({
			methodHint: 'A cheque is logged in the cheque register: it is money once it clears.'
		});
		expect(target.textContent).toContain('A cheque is logged in the cheque register');
	});
});
