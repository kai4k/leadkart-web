/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `AttendanceDayDetailDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { AttendanceDayDto } from './AttendanceDayDto';
import { CorrectionDto } from './CorrectionDto';
import { SignInDto } from './SignInDto';

export const AttendanceDayDetailDto = /*#__PURE__*/ AttendanceDayDto.and(
	/*#__PURE__*/ z
		.object({
			corrections: /*#__PURE__*/ z.array(CorrectionDto),
			sign_ins: /*#__PURE__*/ z.array(SignInDto)
		})
		.passthrough()
);
