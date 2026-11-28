/**
 * The server's list of this person's impersonation sessions, as THIS TAB last read it, kept for the next page load
 * of the tab (`sessionStorage`, see `#lib/utils/session-reads.ts`). The list is the server's answer and nothing the
 * client decides: it is used only while it is younger than the freshness window, only for the person it was read
 * for, and a read the store makes itself (focus after the window, Retry, another tab's signal, every start and end)
 * replaces it. It exists so that loading a page does not cost a call against Go's per-member rate limit.
 */
import { readSessionRead, writeSessionRead, clearSessionReads } from '#lib/utils/session-reads.ts';
import { impersonationSessionDtoSchema } from '../schemas';
import type { ImpersonationSessionDto } from '../types';
import { z } from 'zod';

const NAME = 'impersonation';
const shape = z.object({
	person: z.string(),
	at: z.number(),
	sessions: z.array(impersonationSessionDtoSchema)
});

export function rememberList(
	person: string,
	at: number,
	sessions: ImpersonationSessionDto[]
): void {
	writeSessionRead(NAME, JSON.stringify({ person, at, sessions }));
}

export function readRecentList(
	person: string,
	now: number,
	maxAgeMs: number
): { at: number; sessions: ImpersonationSessionDto[] } | null {
	const raw = readSessionRead(NAME);
	if (raw === null) return null;
	try {
		const parsed = shape.safeParse(JSON.parse(raw));
		if (!parsed.success) return null;
		const { person: owner, at, sessions } = parsed.data;
		return owner === person && at <= now && now - at < maxAgeMs ? { at, sessions } : null;
	} catch {
		return null;
	}
}

/** Another person, sign-out: nothing of this one is left. (`clearUserBrowserState` clears every session read.) */
export function forgetList(): void {
	clearSessionReads();
}
