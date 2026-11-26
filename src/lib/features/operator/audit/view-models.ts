/** Pure display shapes for a platform-access row. */
import type { BadgeVariant } from '#lib/components/ui/badge/index.ts';
import type { PlatformAccessDto } from './schemas';

export function accessKind(kind: PlatformAccessDto['kind']): {
	label: string;
	variant: BadgeVariant;
} {
	return kind === 'write'
		? { label: 'Write', variant: 'warning' }
		: { label: 'Read', variant: 'neutral' };
}

/** What the company's answer was: the HTTP status, coloured by class. */
export function accessOutcome(status: number): { label: string; variant: BadgeVariant } {
	const variant: BadgeVariant = status >= 500 ? 'danger' : status >= 400 ? 'warning' : 'success';
	return { label: String(status), variant };
}

/** `GET /api/v1/users/{userId}` as `/users/{userId}`: the verb is its own column, the prefix is noise. */
export function routeSummary(route: string): string {
	const path = route.includes(' ') ? route.slice(route.indexOf(' ') + 1) : route;
	return path.replace(/^\/api\/v\d+/, '') || path;
}
