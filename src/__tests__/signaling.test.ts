import { describe, expect, it } from 'vitest';
import { normalizeIpForDiscovery } from '../services/signaling';

describe('normalizeIpForDiscovery', () => {
  it('groups IPv4 CGNAT addresses in the same /24 subnet together', () => {
    expect(normalizeIpForDiscovery('203.189.189.229')).toBe('v4:203.189.189');
    expect(normalizeIpForDiscovery('203.189.189.187')).toBe('v4:203.189.189');
    expect(normalizeIpForDiscovery('203.189.189.242')).toBe('v4:203.189.189');
    expect(normalizeIpForDiscovery('203.189.188.10')).not.toBe('v4:203.189.189');
  });

  it('groups IPv6 addresses by carrier prefix', () => {
    expect(normalizeIpForDiscovery('2404:8a00:68:e1fc:daa:8805:afd5:94c5')).toBe(
      'v6:2404:8a00:68'
    );
    expect(normalizeIpForDiscovery('2404:8a00:68:9999::1')).toBe('v6:2404:8a00:68');
  });
});
