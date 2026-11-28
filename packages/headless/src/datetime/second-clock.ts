import { useEffect, useState } from "react";

/**
 * Milliseconds from `nowMs` to the next whole second: 1 to 1000, and a moment that is a
 * boundary itself waits a full second.
 *
 * @param nowMs the moment, as epoch milliseconds
 * @returns how long until the second changes
 */
export function msToNextSecond(nowMs: number): number {
  return 1000 - (nowMs % 1000);
}

const flooredToSecond = (ms: number): number => Math.floor(ms / 1000) * 1000;

/**
 * The current instant, as epoch milliseconds of its second, moving on at each second boundary.
 *
 * @remarks
 * For a clock that proves a screen is being drawn now, such as the running time on a badge. The
 * timer is armed from the wall clock at every tick, so a tab that was suspended and resumed
 * meets the boundary again in place of drifting from it.
 *
 * @returns the second the wall clock is in
 */
export function useSecondClock(): number {
  const [nowMs, setNowMs] = useState<number>(() => flooredToSecond(Date.now()));
  useEffect(() => {
    let id: ReturnType<typeof setTimeout>;
    const arm = (): void => {
      id = setTimeout(() => {
        setNowMs(flooredToSecond(Date.now()));
        arm();
      }, msToNextSecond(Date.now()));
    };
    arm();
    return () => clearTimeout(id);
  }, []);
  return nowMs;
}
