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
 * installed by init). At most 10 reports a page load (createErrorReporter).
 *
 * Server-side hooks (silent session refresh, server i18n init) live in
 * hooks.server.ts.
 *
 * https://svelte.dev/docs/kit/hooks#shared-hooks-handleerror
 */
import { waitLocale } from 'svelte-i18n';
import { initI18n, readDocumentLocale } from '#lib/i18n/index.ts';
import {
	clientErrorReport,
	createErrorReporter,
	reportRoute,
	type ClientErrorKind
} from '#lib/utils/error-reporter.ts';

// One reporter per page load: a loop that throws every frame sends at most 10 reports. The transport (the API
// client) is imported on the first report, never statically: a statically imported module that builds a zod schema
// would be bundled into a chunk that runs before zod-jitless above (a CSP eval violation), and the hooks stay small.
const reporter = createErrorReporter({
	send: (report) =>
		import('#lib/api/client-errors.ts').then(
			(m) => m.reportClientError(report),
			() => {}
		)
});

function reportOutsideKit(error: unknown, kind: ClientErrorKind): void {
	reporter.report(clientErrorReport(error, kind, reportRoute(window.location.pathname)));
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
	window.addEventListener('error', (event) =>
		reportOutsideKit(event.error ?? event.message, 'error')
	);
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
		reporter.report(
			clientErrorReport(
				error,
				'handle',
				event.route?.id ?? reportRoute(event.url?.pathname ?? '/'),
				reference
			)
		);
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
