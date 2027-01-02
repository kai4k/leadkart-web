import { fakeMember } from './fake/vitest.ts';

/** A fake member whose profile texts are always strings, as the profile dialogs take them. */
export function fakeProfiledMember(...args: Parameters<typeof fakeMember>) {
	const member = fakeMember(...args);
	return {
		...member,
		designation: member.designation ?? '',
		department: member.department ?? '',
		status_message: member.status_message ?? ''
	};
}
