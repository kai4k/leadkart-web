/**
 * Typed fakes for what SvelteKit hands server code: the cookie jar and the request / load event. Each property a
 * test gives is checked against the real type; what it leaves out is not there.
 */
import type { Cookies, RequestEvent } from '@sveltejs/kit';

const notFaked = (method: string) => (): never => {
	throw new Error(`cookies.${method} is not faked in this test`);
};

/** A cookie jar: the test's methods (and whatever it records beside them); any other method throws. */
export function cookiesFrom<T extends Partial<Cookies>>(methods: T): Cookies & T {
	return {
		get: notFaked('get'),
		getAll: notFaked('getAll'),
		set: notFaked('set'),
		delete: notFaked('delete'),
		parse: notFaked('parse'),
		serialize: notFaked('serialize'),
		...methods
	};
}

/** An event's parts: functions and built-ins whole, plain objects (`locals`, `params`, `route`) in part. */
type EventParts<E> = {
	[K in keyof E]?: E[K] extends () => Promise<infer Data>
		? () => Promise<Partial<Data>>
		: E[K] extends ((...args: never[]) => unknown) | URL | Request | Cookies
			? E[K]
			: Partial<E[K]>;
};

/** The event (`E` comes from where it is passed) with only the parts the code under test reads. */
export function eventFrom<E = RequestEvent>(parts: NoInfer<EventParts<E>>): E {
	return parts as E;
}

/** Calls an action (or a union of actions) with only the parts of its event that it reads. */
export async function callWith(fn: (event: never) => unknown, parts: object): Promise<unknown> {
	return await (fn as (event: object) => unknown)(parts);
}
