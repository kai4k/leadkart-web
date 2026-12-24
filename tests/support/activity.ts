import { toActivity, type ActivityDto } from '#lib/features/audit/schemas.ts';
import { fakeAuditEvent } from './fake/vitest.ts';

/** One timeline entry: the faker's audit event through the gateway's own mapper, a succeeded one unless told. */
export const activityOf = (over: Partial<ActivityDto> = {}): ActivityDto => ({
	...toActivity(fakeAuditEvent({ succeeded: true }, { include: [] })),
	...over
});
