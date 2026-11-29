/**
 * How many rows a list card of Home shows: the top of its list, "View all" for the rest (owner decision 2026-11-28).
 * Go sends at most this many (`HomeListRows`, leadkart-go `internal/home/app/query/compose.go`, stated in the contract as
 * each Home list's `maxItems`; `tests/unit/contract/home-list-rows.test.ts` fails when the two part); the one list the web
 * reads itself (the rep's reminders) asks Go for this many. The Home's fit is proven at this many rows on every list
 * (`tests/support/home-fixtures.ts`, `GO_ROW_CAPS`). A pure file so the fixtures can read it.
 */
export const HOME_LIST_ROWS = 2;
