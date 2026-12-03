import type { BadgeVariant } from '#lib/components/ui/badge/index.ts';

/** What a `StatusListRow` draws: a request's title, why and when, and where it stands. */
export interface StatusRow {
	id: string;
	title: string;
	sub: string;
	meta: string;
	stateLabel: string;
	stateVariant: BadgeVariant;
}
