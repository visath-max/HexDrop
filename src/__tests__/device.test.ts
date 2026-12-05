import { beforeEach, describe, expect, it } from 'vitest';
import {
  detectDeviceKind,
  getDefaultDeviceName,
  getOrCreateDeviceIdentity,
  saveDeviceName,
} from '../utils/device';

describe('device detection and identity', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('detects watch, tv, iphone, tablet, phone, and laptop accurately', () => {
    expect(detectDeviceKind('Mozilla/5.0', 240, 240, true, 1)).toBe('watch');
    expect(detectDeviceKind('Mozilla/5.0 (SmartTV; Tizen 7.0)', 1920, 1080, false, 0)).toBe('tv');
    expect(
      detectDeviceKind(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)',
        390,
        844,
        true,
        5
      )
    ).toBe('iphone');
    expect(
      detectDeviceKind(
        'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)',
        1024,
        768,
        true,
        5
      )
    ).toBe('tablet');
    expect(
      detectDeviceKind(
        'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Mobile',
        412,
        915,
        true,
        5
      )
    ).toBe('phone');
    expect(
      detectDeviceKind(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)',
        1280,
        800,
        false,
        0
      )
    ).toBe('laptop');
  });

  it('produces friendly default device names', () => {
    expect(getDefaultDeviceName('watch')).toBe('Smart Watch');
    expect(getDefaultDeviceName('iphone')).toBe('iPhone');
    expect(getDefaultDeviceName('phone', 'Android Pixel 9')).toBe('Pixel Phone');
    expect(getDefaultDeviceName('phone', 'Samsung SM-S928')).toBe('Galaxy Phone');
    expect(getDefaultDeviceName('tablet', 'iPad')).toBe('iPad');
    expect(getDefaultDeviceName('tv')).toBe('Smart TV');
    expect(getDefaultDeviceName('laptop', 'Macintosh')).toBe('Mac');
    expect(getDefaultDeviceName('laptop', 'Windows NT 10.0')).toBe('Windows PC');
  });

  it('persists and updates device identity in localStorage', () => {
    const first = getOrCreateDeviceIdentity();
    expect(first.id.length).toBeGreaterThan(10);
    expect(first.name.length).toBeGreaterThan(0);

    const second = getOrCreateDeviceIdentity();
    expect(second.id).toBe(first.id);

    const updated = saveDeviceName('  Studio Mac  ');
    expect(updated.id).toBe(first.id);
    expect(updated.name).toBe('Studio Mac');
    expect(getOrCreateDeviceIdentity().name).toBe('Studio Mac');
  });
});
