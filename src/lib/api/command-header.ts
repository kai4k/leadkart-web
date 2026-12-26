/** The header Go answers a repeated write from: one id per user intent (`command-submit.ts`). */
export const commandHeader = (commandId: string) => ({ 'X-Command-Id': commandId });
