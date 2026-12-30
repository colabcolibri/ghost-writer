// Shared by UI auto-delivery and server-side reservation.
export const INBOX_BATCH_SIZE = 6

// A complete manuscript can take several minutes between tool calls.
const minute = 60_000
export const RUN_LIMITS = { idleMs: 15 * minute, totalMs: 45 * minute, exitMs: 5_000 }
export const STREAM_LIMIT_MS = RUN_LIMITS.totalMs + minute
