import '#lib/zod-jitless.ts'; // must precede every schema-defining module
import type { ClientInit, HandleClientError } from '@sveltejs/kit/hooks';

/**
 * Client-side hooks per SvelteKit 3 canon. Initialises i18n on first paint.
 * handleError is kind-based: `app` (expected `error()`) errors keep the
 * defaults; `framework` (404s etc.) and unexpected errors are logged and
 * reshaped into a safe message for the nearest +error.svelte. An unexpected
 * one (and a framework 5xx) is reported to the BFF's log (POST
 * /api/client-errors) under a fresh reference the error page shows; so are an
 * uncaught error and an unhandled rejection outside Kit (window listeners,
 * installed by init), except the browser's own noise. At most 10 reports a page
 * load (createErrorReporter, loaded with the transport on the first report).
 *
 * Server-side hooks (silent session refresh, server i18n init) live in
 * hooks.server.ts.
 *
 * https://svelte.dev/docs/kit/hooks#shared-hooks-handleerror
 */
import { waitLocale } from 'svelte-i18n';
import { initI18n, readDocumentLocale } from '#lib/i18n/index.ts';
import type { BrowserErrorInput, ClientErrorKind } from '#lib/utils/error-reporter.ts';

// The page load's reporter (at most 10 reports, the same message once in 5 s), with its transport, is imported on the
// first report and kept: never statically, so it is on no route's first load, and no module that builds a zod schema
// lands in a chunk that runs before zod-jitless above (a CSP eval violation). A failed import is dropped (the next
// report tries again): a reporter never reports itself.
let reporter: Promise<((input: BrowserErrorInput) => void) | null> | undefined;
function report(input: BrowserErrorInput): void {
	reporter ??= import('#lib/api/client-errors.ts').then(
		(m) => m.createBrowserErrorReporter(),
		() => {
			reporter = undefined;
			return null;
		}
	);
	void reporter.then((send) => send?.(input));
}

/**
 * Window `error` noise that is not this app's fault: the browser's "ResizeObserver loop" notice, and a cross-origin
 * script's (an extension's) bare "Script error.". Kept here, not in the lazy reporter: noise loads nothing.
 */
function isNoise(message: unknown, error: unknown): boolean {
	if (typeof message !== 'string') return false;
	if (message.startsWith('ResizeObserver loop')) return true;
	return (error === null || error === undefined) && /^Script error\.?$/.test(message);
}

function reportOutsideKit(error: unknown, kind: ClientErrorKind): void {
	report({ error, kind, pathname: window.location.pathname });
}

/** A fresh reference for a report the error page shows (none where randomUUID is missing). */
function newReference(): string | undefined {
	return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
		? crypto.randomUUID()
		: undefined;
}

// Kit's client `init` hook is awaited before hydration, so the locale is
// set before first paint (module-level init raced the first format call).
// A locale chunk that fails to load must not block hydration: the page
// hydrates with the SSR text and svelte-i18n falls back to message ids.
export const init: ClientInit = async () => {
	// Start from the language the server rendered the page in (<html lang>), so there is no
	// English-then-Hindi flash on hydration.
	window.addEventListener('error', (event) => {
		if (isNoise(event.message, event.error)) return;
		reportOutsideKit(event.error ?? event.message, 'error');
	});
	window.addEventListener('unhandledrejection', (event) =>
		reportOutsideKit(event.reason, 'rejection')
	);
	initI18n(readDocumentLocale());
	try {
		await waitLocale();
	} catch (error) {
		console.error('[i18n] locale failed to load; hydrating without it', error);
	}
};

export const handleError: HandleClientError = ({ kind, error, event }) => {
	// Kit 3 routes expected (`error(...)`) errors through this hook too.
	// Keep them on the defaults — only unexpected + framework errors
	// (404s, thrown exceptions) are logged and re-shaped here.
	if (kind === 'app') return;

	const status = kind === 'framework' ? error.status : 500;
	const message = kind === 'framework' ? error.message : 'Internal Error';

	// The devtools still get the whole error.
	console.error('[handleError]', {
		status,
		message,
		pathname: event.url?.pathname,
		error
	});

	// What the person sees as the reference is what the log line carries. A 404 / 4xx is a link or a typo, not a
	// fault: not reported.
	const reference = status >= 500 ? newReference() : undefined;
	if (status >= 500) {
		report({
			error,
			kind: 'handle',
			routeId: event.route?.id ?? undefined,
			pathname: event.url?.pathname ?? '/',
			reference
		});
	}

	// Return a safe error object that SvelteKit passes to the nearest
	// +error.svelte as `page.error`. Do not expose internal stack traces
	// to the user — only the human-readable message.
	return {
		message:
			status === 404
				? 'Page not found'
				: status >= 500
					? 'Something went wrong on our end. Please try again.'
					: message,
		...(reference ? { reference } : {})
	};
};
