/** Mount under `QueryHost`, plus the few form gestures these screens need. */
import { afterEach } from 'vitest';
import { flushSync, mount, unmount, type Component } from 'svelte';
import QueryHost from '../stubs/QueryHost.svelte';
import { shown, until } from './wait.ts';

let mounted: ReturnType<typeof mount> | undefined;
afterEach(async () => {
	if (mounted) await unmount(mounted);
	mounted = undefined;
	document.body.innerHTML = '';
});

export function show(component: unknown, props: object = {}): void {
	const target = document.body.appendChild(document.createElement('div'));
	mounted = mount(QueryHost, {
		target,
		props: { component: component as Component<never>, props }
	});
	flushSync();
}

export async function press(text: string, root: ParentNode = document): Promise<void> {
	(await shown<HTMLButtonElement>('button', text, root)).click();
	flushSync();
}

export async function type(name: string, value: string): Promise<void> {
	const field = await until(() => {
		const el = document.querySelector<HTMLInputElement>(`[name="${name}"]`);
		if (!el) throw new Error(`no field ${name}`);
		return el;
	});
	field.value = value;
	field.dispatchEvent(new Event('input', { bubbles: true }));
	flushSync();
}

export async function submit(formId: string): Promise<void> {
	const form = await shown<HTMLFormElement>(`form#${formId}`);
	form.requestSubmit();
	flushSync();
}
