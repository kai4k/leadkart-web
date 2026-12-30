/**
 * The look Go last answered for the signed-in person (its read, then each PUT), as THIS TAB knows it, so a later page
 * load does not read it again (`sessionStorage`, see `#lib/utils/session-reads.ts`; cleared on sign-out). Only the
 * server's answer is kept, never the cookie: the sync compares the cookie with it and saves what differs.
 */
import { readSessionRead, writeSessionRead } from '#lib/utils/session-reads.ts';
import { isPreferenceValue, SERVER_PREFERENCE_KEYS, type ServerPreferences } from './schema';

const NAME = 'preferences';

export function rememberLook(person: string, look: ServerPreferences): void {
	writeSessionRead(NAME, JSON.stringify({ person, look }));
}

/** The kept look when it is this person's and every axis is a legal value; otherwise null (the sync reads Go). */
export function readKnownLook(person: string): ServerPreferences | null {
	const raw = readSessionRead(NAME);
	if (raw === null) return null;
	try {
		const parsed: unknown = JSON.parse(raw);
		if (typeof parsed !== 'object' || parsed === null) return null;
		const { person: owner, look } = parsed as { person?: unknown; look?: unknown };
		if (owner !== person || typeof look !== 'object' || look === null) return null;
		const axes = look as Record<string, unknown>;
		if (!SERVER_PREFERENCE_KEYS.every((k) => isPreferenceValue(k, axes[k]))) return null;
		return Object.fromEntries(SERVER_PREFERENCE_KEYS.map((k) => [k, axes[k]])) as ServerPreferences;
	} catch {
		return null;
	}
}
