/**
 * Cumulative listening clock. Its origin is the listening session, not a track,
 * playlist, position, queue, or a periodic UI tick. Time is counted only while
 * confirmed playback is active. The clock source is injected for deterministic tests.
 */
export class SessionClock {
  constructor({ elapsedMs = 0, now = () => performance.now() } = {}) {
    this.now = now;
    this.baseMs = Number.isFinite(elapsedMs) ? Math.max(0, elapsedMs) : 0;
    this.startedAt = null;
  }

  get running() {
    return this.startedAt !== null;
  }

  elapsed(at = this.now()) {
    return this.baseMs + (this.running ? Math.max(0, at - this.startedAt) : 0);
  }

  setPlaying(isPlaying, at = this.now()) {
    const shouldRun = Boolean(isPlaying);
    if (shouldRun === this.running) return false;
    if (shouldRun) {
      this.startedAt = at;
    } else {
      this.baseMs = this.elapsed(at);
      this.startedAt = null;
    }
    return true;
  }

  /**
   * Reset is intentionally explicit. If music is playing, a new session starts
   * immediately at zero. If paused, it remains paused at zero.
   */
  reset(at = this.now()) {
    const wasRunning = this.running;
    this.baseMs = 0;
    this.startedAt = wasRunning ? at : null;
  }

  snapshot(at = this.now()) {
    return { version: 1, elapsedMs: this.elapsed(at) };
  }
}

export function formatSession(ms) {
  const total = Math.floor((Number.isFinite(ms) ? Math.max(0, ms) : 0) / 1000);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return [hours, minutes, seconds].map(n => String(n).padStart(2, '0')).join(':');
}

export const SESSION_STORAGE_KEY = 'maxound-session-clock-v1';

export function loadSession(storage) {
  try {
    const raw = JSON.parse(storage.getItem(SESSION_STORAGE_KEY) || 'null');
    if (raw?.version === 1 && Number.isFinite(raw.elapsedMs) && raw.elapsedMs >= 0) return raw.elapsedMs;
  } catch {
    // Corrupt or unavailable local storage should never block music playback.
  }
  return 0;
}

export function saveSession(storage, clock) {
  try {
    storage.setItem(SESSION_STORAGE_KEY, JSON.stringify(clock.snapshot()));
    return true;
  } catch {
    return false;
  }
}
