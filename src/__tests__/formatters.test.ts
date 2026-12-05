import { describe, expect, it } from 'vitest';
import {
  extractHttpUrl,
  formatBytes,
  formatEta,
  formatSpeed,
  generatePin,
  isLikelyUrl,
  isValidPin,
} from '../utils/formatters';

describe('formatters', () => {
  it('formats byte sizes cleanly across units', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(-10)).toBe('0 B');
    expect(formatBytes(Number.NaN)).toBe('0 B');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1024)).toBe('1.0 KB');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB');
    expect(formatBytes(2.5 * 1024 * 1024 * 1024)).toBe('2.5 GB');
  });

  it('formats speeds cleanly', () => {
    expect(formatSpeed(0)).toBe('0 B/s');
    expect(formatSpeed(-100)).toBe('0 B/s');
    expect(formatSpeed(42.8 * 1024 * 1024)).toBe('42.8 MB/s');
  });

  it('formats ETA values cleanly', () => {
    expect(formatEta(null)).toBe('');
    expect(formatEta(-1)).toBe('');
    expect(formatEta(0)).toBe('0s left');
    expect(formatEta(18.2)).toBe('19s left');
    expect(formatEta(130)).toBe('2m 10s');
    expect(formatEta(3660)).toBe('1h 1m');
  });

  it('generates and validates 4-digit PINs in 1000-9999', () => {
    for (let i = 0; i < 50; i += 1) {
      const pin = generatePin();
      expect(isValidPin(pin)).toBe(true);
      const numeric = Number(pin);
      expect(numeric).toBeGreaterThanOrEqual(1000);
      expect(numeric).toBeLessThanOrEqual(9999);
    }
    expect(isValidPin('1234')).toBe(true);
    expect(isValidPin(' 4567 ')).toBe(true);
    expect(isValidPin('123')).toBe(false);
    expect(isValidPin('12345')).toBe(false);
    expect(isValidPin('abcd')).toBe(false);
  });

  it('extracts and validates HTTP/HTTPS URLs', () => {
    expect(extractHttpUrl('https://hexdrop.app/room?pin=1234')).toBe(
      'https://hexdrop.app/room?pin=1234'
    );
    expect(extractHttpUrl('check out http://192.168.1.10:5173/ now')).toBe(
      'http://192.168.1.10:5173/'
    );
    expect(extractHttpUrl('ftp://example.com/file')).toBeNull();
    expect(extractHttpUrl('plain text message')).toBeNull();

    expect(isLikelyUrl('https://example.com')).toBe(true);
    expect(isLikelyUrl('http://localhost:8787')).toBe(true);
    expect(isLikelyUrl('https://example.com extra')).toBe(false);
    expect(isLikelyUrl('javascript:alert(1)')).toBe(false);
    expect(isLikelyUrl('hello world')).toBe(false);
  });
});
