/**
 * Auth feature view-models — pure transforms from UserDto
 * to render-ready shapes. No async, no side effects, no DOM access.
 * Per CLAUDE.md gateway → service → VM → component layering.
 */
import { defineStatusMap } from '#lib/utils/status-badge-map.ts';
import type { StatusPillOption } from '#lib/components/ui/index.ts';
import type { UserDto } from './types';

export { displayName, initials } from '#lib/utils/person-name.ts';

/**
 * Membership status as a badge (ADR 0079): `active`; `inactive` = switched off, still with the company; `left` = an
 * ex-employee. The profile, the team list, the org tree and the operator's person pane.
 */
export const userStatus = defineStatusMap<UserDto['status']>({
	active: { label: 'Active', variant: 'success' },
	inactive: { label: 'Inactive', variant: 'warning' },
	left: { label: 'Left', variant: 'neutral' }
});

/** The same map as `StatusPill` options, so every member status on screen is one pill. */
export const USER_STATUS_OPTIONS: StatusPillOption[] = (
	['active', 'inactive', 'left'] as const satisfies ReadonlyArray<UserDto['status']>
).map((value) => ({ value, ...userStatus(value) }));
