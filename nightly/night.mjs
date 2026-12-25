// Which night is it? A night runs from 15:00 to 15:00 UTC, so a late start still counts for the right one.
export const nightOf = (now = Date.now()) => new Date(now - 15 * 36e5).toISOString().slice(0, 10);
