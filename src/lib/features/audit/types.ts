/** What a feed read asks of Go. */
export type ActivityParams = {
	cursor?: string | null;
	/** Go's `page_size`. */
	pageSize?: number;
	/** The company feed only: a membership id ("everything X did"; a member who left still has a trail). */
	actor?: string;
	/** The company feed only: events at or after this time (RFC 3339). */
	from?: string;
	/** The company feed only: events before this time (RFC 3339, exclusive). */
	to?: string;
};
