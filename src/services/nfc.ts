interface NdefRecordLike {
  recordType: string;
  data?: DataView | ArrayBuffer | string;
}

interface NdefReadingEventLike extends Event {
  message: {
    records: NdefRecordLike[];
  };
}

interface NdefReaderLike extends EventTarget {
  write: (
    message: { records: Array<{ recordType: string; data: string }> },
    options?: { signal?: AbortSignal }
  ) => Promise<void>;
  scan: (options?: { signal?: AbortSignal }) => Promise<void>;
}

interface NdefReaderConstructor {
  new (): NdefReaderLike;
}

function getNdefReaderConstructor(): NdefReaderConstructor | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const ctor = (window as unknown as { NDEFReader?: NdefReaderConstructor }).NDEFReader;
  return typeof ctor === 'function' ? ctor : null;
}

function extractPinFromNdefData(raw: string): string | null {
  const trimmed = raw.trim();
  if (/^\d{4}$/.test(trimmed)) {
    return trimmed;
  }
  try {
    const url = new URL(trimmed);
    const pin = url.searchParams.get('pin');
    if (pin && /^\d{4}$/.test(pin.trim())) {
      return pin.trim();
    }
  } catch {
    const match = trimmed.match(/pin=(\d{4})/);
    if (match) {
      return match[1];
    }
  }
  return null;
}

function decodeRecordData(record: NdefRecordLike): string {
  if (typeof record.data === 'string') {
    return record.data;
  }
  if (record.data instanceof DataView) {
    return new TextDecoder().decode(record.data);
  }
  if (record.data instanceof ArrayBuffer) {
    return new TextDecoder().decode(new Uint8Array(record.data));
  }
  return '';
}

export function isNfcSupported(): boolean {
  return getNdefReaderConstructor() !== null;
}

export async function writePinNdef(url: string): Promise<void> {
  const NdefCtor = getNdefReaderConstructor();
  if (!NdefCtor) {
    throw new Error('Web NFC is not supported on this device');
  }
  const reader = new NdefCtor();
  await reader.write({
    records: [{ recordType: 'url', data: url }]
  });
}

export async function scanPinNdef(
  onPin: (pin: string) => void,
  onError?: (err: Error) => void
): Promise<() => void> {
  const NdefCtor = getNdefReaderConstructor();
  if (!NdefCtor) {
    throw new Error('Web NFC is not supported on this device');
  }

  const reader = new NdefCtor();
  const controller = new AbortController();

  reader.addEventListener('reading', (evt) => {
    const readingEvt = evt as NdefReadingEventLike;
    const records = readingEvt.message?.records ?? [];
    for (const record of records) {
      const text = decodeRecordData(record);
      const pin = extractPinFromNdefData(text);
      if (pin) {
        onPin(pin);
        return;
      }
    }
  });

  reader.addEventListener('readingerror', () => {
    onError?.(new Error('Could not read NFC tag'));
  });

  await reader.scan({ signal: controller.signal });

  return () => {
    controller.abort();
  };
}
