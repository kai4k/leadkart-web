/**
 * The list of this person's impersonation sessions as THIS TAB last knew it, kept for the next page load of the tab
 * (`sessionStorage`, see `#lib/utils/session-reads.ts`), so that loading a page does not cost a call against Go's
 * per-member rate limit. It is used only while it is younger than the freshness window and only for the person it
 * was kept for.
 *
 * What is kept is what the server said: its list (a read that answered while no start or end was under way), or the
 * list a start or end the server accepted leaves (the provisional session a start shows, the list without the ended
 * one). While a start or end is under way nothing is kept (`dropList`): its outcome is not known, so the next load
 * asks the server rather than show the list from before it (RR-I2: when in doubt the indicator is SHOWN).
 */
import {
	clearSessionReads,
	readSessionRead,
	removeSessionRead,
	writeSessionRead
} from '#lib/utils/session-reads.ts';
import { impersonationSessionDtoSchema } from '../schemas';
import type { ImpersonationSessionDto } from '../types';
import { z } from 'zod';

const NAME = 'impersonation';
const shape = z.object({
	person: z.string(),
	at: z.number(),
	// a started session is kept before the read that lists it: the create answer names no operator yet
	sessions: z.array(
		impersonationSessionDtoSchema.extend({
			operator_id: z.union([z.string().uuid(), z.literal('')])
		})
	)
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

/** A start or end is under way: what was kept is no longer known to be the server's list. */
export function dropList(): void {
	removeSessionRead(NAME);
}

/** Another person, sign-out: nothing of this one is left. (`clearUserBrowserState` clears every session read.) */
export function forgetList(): void {
	clearSessionReads();
}
