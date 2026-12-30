import type { TokenPair } from "../types.js";
import { undecidedRefresh } from "./undecided-refresh.js";

export interface AutoRefreshSchedulerOptions {
  /** Seconds before expiry to trigger refresh. Defaults to `60`. */
  refreshBeforeExpirySeconds?: number;
  /** Minimum interval between refreshes in seconds. Defaults to `30`. */
  minIntervalSeconds?: number;
  /** Called when the issuer refuses a scheduled refresh, with what the refresh threw. One it did not decide on is tried again. */
  onRefreshFailed?: (error: unknown) => void;
}

/**
 * Timer-based background token refresh scheduler.
 *
 * Schedules a refresh before the access token expires, with deduplication
 * via a minimum interval guard.
 */
export class AutoRefreshScheduler {
  private timerId: ReturnType<typeof setTimeout> | null = null;
  private lastRefreshAt = 0;

  constructor(private readonly options: AutoRefreshSchedulerOptions = {}) {}

  /**
   * Starts the schedule. `refreshFn` may resolve `null` to say it skipped this refresh; the
   * schedule then stops until the next `start`.
   */
  start(
    refreshFn: () => Promise<TokenPair | null>,
    getExpiresAt: () => number | null,
  ): void {
    this.stop();
    this.schedule(refreshFn, getExpiresAt);
  }

  stop(): void {
    if (this.timerId !== null) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  isRunning(): boolean {
    return this.timerId !== null;
  }

  private schedule(
    refreshFn: () => Promise<TokenPair | null>,
    getExpiresAt: () => number | null,
  ): void {
    const expiresAt = getExpiresAt();
    if (!expiresAt) return;

    const buffer = (this.options.refreshBeforeExpirySeconds ?? 60) * 1000;
    const minInterval = (this.options.minIntervalSeconds ?? 30) * 1000;

    const refreshAt = expiresAt - buffer;
    const now = Date.now();
    const timeSinceLastRefresh = now - this.lastRefreshAt;

    let delay = Math.max(refreshAt - now, 0);
    if (timeSinceLastRefresh < minInterval) {
      delay = Math.max(delay, minInterval - timeSinceLastRefresh);
    }

    this.timerId = setTimeout(async () => {
      this.timerId = null;
      try {
        this.lastRefreshAt = Date.now();
        const pair = await refreshFn();
        if (pair !== null) this.schedule(refreshFn, getExpiresAt);
      } catch (error) {
        // A request that never reached the issuer, or met one that was busy, says nothing about the
        // session: try again after the minimum interval rather than reporting a failure that would end it.
        if (undecidedRefresh(error)) {
          this.schedule(refreshFn, getExpiresAt);
          return;
        }
        this.options.onRefreshFailed?.(error);
      }
    }, delay);
  }
}
