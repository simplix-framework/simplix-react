/** The status an error carries, its own or the one of the issuer's answer an {@link AuthError} was made of. */
function statusOf(error: Error): number | undefined {
  const { status, issuerStatus } = error as { status?: unknown; issuerStatus?: unknown };
  return [status, issuerStatus].find((one): one is number => typeof one === "number");
}

/** Whether an answer says that the issuer could not deal with the refresh now: timed out, too many requests, a server that failed or is being replaced. */
function busy(status: number | undefined): boolean {
  return status === 408 || status === 429 || (status !== undefined && status >= 500 && status < 600);
}

/**
 * The failure of a refresh that says nothing about the session, or `undefined` where the issuer refused it.
 *
 * <p>A refresh that never reached the issuer (a `TypeError`: offline, a laptop waking up) and one the issuer,
 * or a gateway in its place, answered with 408, 429 or a 5xx both leave the refresh token as good as it was. A
 * session ended by them would sign everybody out while the server is replaced. Any other answer is the
 * issuer's word on the session.
 *
 * @param error what the refresh threw
 * @returns the failure itself, taken out of the {@link AuthError} it may have arrived in
 */
export function undecidedRefresh(error: unknown): Error | undefined {
  return [error, error instanceof Error ? error.cause : undefined].find(
    (one): one is Error => one instanceof Error && (one instanceof TypeError || busy(statusOf(one))),
  );
}
