import { describe, expect, it } from 'vitest';
import { formatAgo, formatClock, formatDuration } from './time';

const MINUTE = 60_000;

describe('time formatting', () => {
  it('shows the two largest units', () => {
    expect(formatDuration(6 * 24 * 60 * MINUTE + 4 * 60 * MINUTE + MINUTE)).toBe('6d 4h');
    expect(formatDuration(200 * MINUTE)).toBe('3h 20m');
    expect(formatDuration(180 * MINUTE)).toBe('3h');
    expect(formatDuration(-5)).toBe('0m');
  });

  it('counts down to zero', () => {
    expect(formatClock(4 * MINUTE + 8_100)).toBe('4:09');
    expect(formatClock(-1)).toBe('0:00');
  });

  it('says how long ago', () => {
    const now = Date.parse('2026-01-01T01:00:00Z');
    expect(formatAgo('2026-01-01T00:59:30Z', now)).toBe('just now');
    expect(formatAgo('2026-01-01T00:48:00Z', now)).toBe('12m ago');
  });
});
