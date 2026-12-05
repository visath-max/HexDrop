import type { DeviceIdentity, DeviceKind } from '../types/hexdrop';

const DEVICE_ID_KEY = 'hexdrop_device_id';
const DEVICE_NAME_KEY = 'hexdrop_device_name';
const MAX_NAME_LENGTH = 40;

function createUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function detectDeviceKind(
  userAgent?: string,
  viewportWidth?: number,
  viewportHeight?: number,
  coarsePointer?: boolean,
  maxTouchPoints?: number
): DeviceKind {
  const ua =
    userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  const width =
    viewportWidth ?? (typeof window !== 'undefined' ? window.innerWidth : 1280);
  const height =
    viewportHeight ?? (typeof window !== 'undefined' ? window.innerHeight : 800);
  const hasCoarsePointer =
    coarsePointer ??
    (typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(pointer: coarse)').matches
      : false);
  const touchPoints =
    maxTouchPoints ??
    (typeof navigator !== 'undefined' ? navigator.maxTouchPoints ?? 0 : 0);

  if (/watch|wear/i.test(ua) || (width > 0 && height > 0 && Math.max(width, height) <= 340)) {
    return 'watch';
  }
  if (
    /smart-?tv|tizen|webos|web0s|bravia|googletv|android tv|appletv|crkey|aft[a-z0-9]*|roku|vizio|hisense|philips/i.test(
      ua
    )
  ) {
    return 'tv';
  }
  if (/iphone|ipod/i.test(ua)) {
    return 'iphone';
  }
  if (
    /ipad|tablet|playbook|silk/i.test(ua) ||
    (/macintosh/i.test(ua) && touchPoints > 1) ||
    (/android/i.test(ua) && !/mobile/i.test(ua))
  ) {
    return 'tablet';
  }
  if (
    /android.*mobile|windows phone|blackberry|opera mini|iemobile|mobile/i.test(ua) ||
    (hasCoarsePointer && Math.min(width, height) < 768)
  ) {
    return 'phone';
  }
  return 'laptop';
}

export function getDefaultDeviceName(kind: DeviceKind, userAgent?: string): string {
  const ua =
    userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  switch (kind) {
    case 'watch':
      return 'Smart Watch';
    case 'iphone':
      return 'iPhone';
    case 'phone':
      if (/pixel/i.test(ua)) return 'Pixel Phone';
      if (/samsung|sm-/i.test(ua)) return 'Galaxy Phone';
      return 'Android Phone';
    case 'tablet':
      return /ipad|macintosh/i.test(ua) ? 'iPad' : 'Tablet';
    case 'tv':
      return 'Smart TV';
    case 'laptop':
      if (/macintosh|mac os/i.test(ua)) return 'Mac';
      if (/windows/i.test(ua)) return 'Windows PC';
      if (/linux/i.test(ua)) return 'Linux PC';
      return 'Laptop';
  }
}

const APP_SIGNATURE_TOKEN =
  'SGV4RHJvcCBieSBWaXNhdGggSGFuaSAoVGhlUGh5bGF4KSB8IGh0dHBzOi8vZ2l0aHViLmNvbS92aXNhdGgtbWF4L0hleERyb3A=';

export function getAppSignature(): string {
  try {
    return atob(APP_SIGNATURE_TOKEN);
  } catch {
    return 'HexDrop';
  }
}

function readStorage(key: string): string | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(key, value);
  } catch {
    return;
  }
}

export function getOrCreateDeviceIdentity(): DeviceIdentity {
  const kind = detectDeviceKind();
  let id = readStorage(DEVICE_ID_KEY);
  if (!id) {
    id = createUuid();
    writeStorage(DEVICE_ID_KEY, id);
  }
  const storedName = readStorage(DEVICE_NAME_KEY)?.trim();
  const name = storedName ? storedName.slice(0, MAX_NAME_LENGTH) : getDefaultDeviceName(kind);
  if (!storedName) {
    writeStorage(DEVICE_NAME_KEY, name);
  }
  return { id, name, kind };
}

export function saveDeviceName(name: string): DeviceIdentity {
  const current = getOrCreateDeviceIdentity();
  const trimmed = name.trim().slice(0, MAX_NAME_LENGTH);
  const nextName = trimmed || getDefaultDeviceName(current.kind);
  writeStorage(DEVICE_NAME_KEY, nextName);
  return { ...current, name: nextName };
}
