import { MatchStatus } from '@squadup/types';

/** The clock runs only in these statuses. Half time, penalties and the end stop it. */
const RUNNING: string[] = [MatchStatus.LIVE, MatchStatus.EXTRA_TIME];

export interface ClockFields {
  status: string;
  startedAt: Date | null;
  clockSeconds: number;
  clockStartedAt: Date | null;
}

/**
 * When the clock last started running, or null if it is stopped.
 * Matches that were already live before the clock columns existed have no clockStartedAt, so they
 * count from startedAt.
 */
function runningSince(m: ClockFields): Date | null {
  if (m.clockStartedAt) return m.clockStartedAt;
  if (RUNNING.includes(m.status) && m.startedAt && m.clockSeconds === 0) return m.startedAt;
  return null;
}

/** Seconds played at `now`. */
export function clockSecondsAt(m: ClockFields, now: Date = new Date()): number {
  const since = runningSince(m);
  const extra = since ? Math.max(0, Math.floor((now.getTime() - since.getTime()) / 1000)) : 0;
  return m.clockSeconds + extra;
}

/** The clock columns to store when a match moves to `toStatus`. */
export function nextClock(
  m: ClockFields,
  toStatus: string,
  now: Date = new Date(),
): { clockSeconds: number; clockStartedAt: Date | null } {
  const since = runningSince(m);
  const willRun = RUNNING.includes(toStatus);
  if (since && !willRun) {
    // Stop: bank the time played so far.
    return { clockSeconds: clockSecondsAt(m, now), clockStartedAt: null };
  }
  if (!since && willRun) {
    // Start or resume.
    return { clockSeconds: m.clockSeconds, clockStartedAt: now };
  }
  // No change in running state: keep the clock as it is.
  return { clockSeconds: m.clockSeconds, clockStartedAt: since };
}

/** What clients receive: time banked, when it is running from (or null), and the server's time. */
export function clockPayload(m: ClockFields, now: Date = new Date()) {
  const since = runningSince(m);
  return {
    seconds: m.clockSeconds,
    runningSince: since ? since.toISOString() : null,
    serverNow: now.toISOString(),
  };
}
