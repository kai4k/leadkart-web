// See https://svelte.dev/docs/kit/types#app
// for information about these interfaces
import type { Capabilities } from '#lib/features/auth/api.ts';
import type { AppLocale } from '#lib/i18n/index.ts';
import type { Preferences } from '#lib/features/preferences/schema.ts';
import type { ChequeHandoff } from '#lib/utils/cheque-handoff.ts';
import type { PaneState } from '#lib/hooks/use-pane-selection.svelte.ts';

declare global {
	namespace App {
		interface Error {
			message: string;
			/**
			 * A 429's wait, from Go's `Retry-After` (`#lib/server/go-rate-limit.ts`): the error page says
			 * "Try again in N seconds". Absent on every other error, and on a 429 Go sent no usable wait for.
			 */
			retryAfterSeconds?: number;
			/**
			 * The request's correlation id, set by the server's `handleError` for an unexpected error: the error page shows
			 * its first 8 characters ("Reference"), the same id Go and the BFF logged. Absent on an expected `error()`.
			 */
			reference?: string;
		}
		interface Locals {
			/** The request's correlation id (`#lib/server/correlation.ts`), set first in the handle sequence. */
			correlationId: string;
			/** The decoded `lk_ui` cookie (presentation only), set by htmlShellHandle. */
			preferences: Preferences;
			/** The request's language, negotiated from Accept-Language by htmlShellHandle. */
			locale: AppLocale;
			/**
			 * Outcome of the silent refresh in hooks.server.ts; unset when none was
			 * attempted. `unavailable` = Go could not be reached: the session may be fine.
			 */
			refreshOutcome?: 'renewed' | 'none' | 'rejected' | 'unavailable';
		}
		interface PageData {
			/**
			 * SSR-bootstrapped capabilities from the (app) root layout server load.
			 * Available in all (app) routes via $page.data.capabilities.
			 * Undefined in (auth) routes and the root layout.
			 */
			capabilities?: Capabilities;
			/**
			 * The `lk_csrf` double-submit value from the root layout server load (null when there is no
			 * session). The error page puts it in its sign-out form so signing out works without JS.
			 */
			csrfToken?: string | null;
			/** The decoded `lk_ui` cookie from the root layout server load (presentation only). */
			preferences?: Preferences;
		}
		interface PageState {
			/**
			 * The record open in an app's detail pane (`createPaneSelection`, `#lib/hooks`): a history entry, so Back
			 * closes it. A person's, member's or company's identifier lives only here, never in the URL (CLAUDE.md
			 * rule 10).
			 */
			pane?: PaneState;
			/**
			 * The customer, order and amount a cheque is being logged for, handed over from a payment or an invoice
			 * (`#lib/utils/cheque-handoff.ts`). In the state, never the URL: a customer's name and amount stay out of
			 * the address bar (CLAUDE.md rule 10).
			 */
			chequeHandoff?: ChequeHandoff;
			/**
			 * Home's "View all" of the caller's own reminders opens the follow-ups worklist as the card read them:
			 * Go's `responsible=me` (the reminders that remind the caller, a leaver's they hold included). In the state, never
			 * the URL.
			 */
			followUpsResponsible?: 'me';
			/** The members a Home number was about: the list filters by them. In the state, never the URL. */
			homeMembers?: string[];
		}
		// interface Platform {}
	}
}

export {};
