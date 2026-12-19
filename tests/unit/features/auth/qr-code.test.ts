import { afterEach, describe, expect, it } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import QrCode from '#lib/features/auth/components/QrCode.svelte';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
});

describe('QrCode', () => {
	it('renders a square matrix with a label', () => {
		target = document.body.appendChild(document.createElement('div'));
		component = mount(QrCode, {
			target,
			props: { value: 'otpauth://totp/LeadKart:a@b.test?secret=JBSWY3DPEHPK3PXP', label: 'QR' }
		});
		flushSync();
		const svg = target.querySelector('svg[role="img"][aria-label="QR"]')!;
		const [, , width, height] = svg.getAttribute('viewBox')!.split(' ').map(Number);
		expect(width).toBe(height);
		expect(svg.querySelectorAll('rect').length).toBeGreaterThan(100);
	});
});
