/** The Firebase custom token in the answer to a correct code. */
export function customTokenFrom(json: unknown): string {
  const { customToken } = (json ?? {}) as { customToken?: unknown };
  if (typeof customToken !== 'string' || !customToken) {
    throw new Error('The sign-in could not be completed. Please try again.');
  }
  return customToken;
}
