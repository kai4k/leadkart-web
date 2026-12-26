/**
 * The one header the proxy takes from the browser: `X-Command-Id`, the idempotency key of a write. Go replays the
 * stored 2xx for a repeated id, so a command sent again after a lost answer is not done twice. Go scopes the replay to
 * the verified caller (person, membership, tenant, session, method and path), so a browser-chosen id only ever replays
 * that caller's own answer. An answer holding a secret is never replayed whole: Go stores nothing for the auth routes,
 * password resets, activations and reactivate, and only named fields for impersonation sessions and share links
 * (`common/idempotency`, `WithReplayFields`).
 */
import { isUuid } from '#lib/utils/uuid.ts';

const COMMAND_ID_HEADER = 'x-command-id';
const WRITES = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/** The browser's command id to send to Go for this request, or null when it must not be sent. */
export function forwardedCommandId(method: string, headers: Headers): string | null {
	if (!WRITES.has(method)) return null;
	const value = headers.get(COMMAND_ID_HEADER);
	return value !== null && isUuid(value) ? value : null;
}
