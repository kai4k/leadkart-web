/**
 * Session store — Svelte 5 reactive store via factory + singleton.
 *
 * BFF model: the browser never holds access/refresh tokens. Auth state
 * is entirely owned by the SvelteKit Node server (httpOnly cookies).
 * The session store derives principal from $page.data.capabilities —
 * the SSR-bootstrapped capabilities snapshot from +layout.server.ts.
 *
 * No localStorage reads/writes. No JWT decoding. No auth hooks wired
 * to the API client (CSRF header injection happens directly in bff-client.ts).
 *
 * The store exposes:
 *   - principal: derived from $page.data.capabilities (null = signed-out)
 *   - isAuthenticated: boolean getter
 *   - logout(): calls /auth/logout BFF endpoint + navigates to /signin
 *
 * Svelte canon: a factory returning an object with reactive getters.
 * The module-level export is the singleton — safe because the closure
 * proxy state (none here; everything is derived from $page.data) lives
 * inside the factory.
 */

import { page } from '$app/state';
import { get } from 'svelte/store';
import { _ } from 'svelte-i18n';
import { toast } from '#lib/components/ui/index.ts';
import { announceContextChange } from '#lib/api/operator-scope.ts';
import { clearUserBrowserState } from '#lib/api/query-client.ts';
import { logout as logoutRequest } from '../api';
import { releaseLeaveGuards } from '#lib/hooks/use-leave-guard.svelte.ts';
import { can, canAny, type Capabilities } from '../capabilities.ts';
import type { SessionPrincipal } from '../types';

export interface Session {
	readonly principal: SessionPrincipal | null;
	/** What Go said about the caller (SSR-bootstrapped, `page.data`); null when signed out. */
	readonly capabilities: Capabilities | null;
	/** An operator is acting inside another tenant (the BFF sends the scope header). */
	readonly inTenantContext: boolean;
	/** Acting inside a COMPANY: a tenant context that is not LeadKart's own tenant (the layout sends `isPlatform`). */
	readonly inCompanyScope: boolean;
	readonly isAuthenticated: boolean;
	/** The one permission rule: in `effective_permissions` (minus what Go refuses in tenant context). */
	can(permission: string): boolean;
	canAny(...permissions: string[]): boolean;
	logout(): Promise<void>;
}

function createSession(): Session {
	/**
	 * Derive the current principal from the SSR-bootstrapped capabilities
	 * in $page.data. On first render (SSR), this is populated from the
	 * +layout.server.ts load. On navigation, SvelteKit re-runs the load
	 * and updates reactively.
	 *
	 * Returns null when capabilities are absent (auth route, sign-out,
	 * or layout server redirect to /signin before load completes).
	 */
	function readCapabilities(): Capabilities | null {
		return (page.data as { capabilities?: Capabilities }).capabilities ?? null;
	}
	function readInTenantContext(): boolean {
		return (page.data as { inTenantContext?: boolean }).inTenantContext === true;
	}

	function readPrincipal(): SessionPrincipal | null {
		const caps = readCapabilities();
		if (!caps) return null;
		return {
			personId: caps.person_id,
			tenantId: caps.tenant_id,
			tenantSlug: caps.tenant_slug,
			membershipId: caps.membership_id,
			email: caps.email,
			isPlatform: caps.is_platform,
			tier: caps.tier,
			rank: caps.rank
		};
	}

	/**
	 * Sign the user out. Calls the BFF /auth/logout endpoint which:
	 *   1. Best-effort revokes the refresh token server-side (Go)
	 *   2. Clears all three auth cookies (__Host-lk_access, lk_refresh, lk_csrf)
	 *
	 * Then navigates to /signin via full page reload (clears in-memory
	 * state + ensures +layout.server.ts runs clean with no cookies).
	 *
	 * Only the BFF ends a session: when the request fails the cookies are still set, so the user stays
	 * and is told, with nothing dropped.
	 */
	async function logout(): Promise<void> {
		try {
			await logoutRequest();
		} catch {
			toast.error(get(_)('shell.userMenu.signOutFailed'));
			return;
		}
		// The person the browser holds just changed: the other tabs reload instead of collecting 409s.
		announceContextChange('session');
		clearUserBrowserState();
		// The user chose to leave: an open form with unsaved input must not stop it with a prompt.
		releaseLeaveGuards();

		// Full page reload — ensures SvelteKit re-runs +layout.server.ts
		// which will find no access cookie and redirect to /signin. Using
		// window.location.href instead of goto() so the redirect is clean
		// and the in-memory query cache is fully purged.
		window.location.href = '/signin';
	}

	return {
		get principal() {
			return readPrincipal();
		},
		get capabilities() {
			return readCapabilities();
		},
		get inTenantContext() {
			return readInTenantContext();
		},
		get inCompanyScope() {
			const data = page.data as { tenantContext?: { isPlatform: boolean } | null };
			return readInTenantContext() && data.tenantContext?.isPlatform !== true;
		},
		get isAuthenticated() {
			return readPrincipal() !== null;
		},
		can: (permission) => can(readCapabilities(), permission, readInTenantContext()),
		canAny: (...permissions) => canAny(readCapabilities(), permissions, readInTenantContext()),
		logout
	};
}

/**
 * Singleton export. Per CLAUDE.md rule 4, the ban on module-level
 * `$state` is to avoid silent cross-module reactivity breakage; this
 * factory holds no `$state` at module scope — `readPrincipal()` reads
 * `page.data` (Svelte-tracked at call site) every access, so there's
 * nothing to break.
 */
export const session = createSession();
