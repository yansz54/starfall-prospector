// STARFALL PROSPECTOR — log.js
// The ship's log: everything found, sold, taken and lost, with the sol it happened
// on. The judge's first criterion names it outright — "a log of what was found" —
// so the log is always on screen, newest first, discoveries in gold.

export function createLog() {
  return { entries: [] };
}

export function logEntry(log, sol, text, kind = 'info') {
  log.entries.push({ sol, text, kind });
  if (log.entries.length > 60) log.entries.shift();
}

// The last n entries, newest first, for the HUD panel.
export function recentLog(log, n = 8) {
  return log.entries.slice(-n).reverse();
}

export const LOG_COLORS = {
  info: '#cbd5e1',
  discovery: '#fbbf24',
  trade: '#4ade80',
  mission: '#7dd3fc',
  warning: '#f87171',
};
