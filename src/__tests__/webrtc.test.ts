import { describe, expect, it } from 'vitest';
import {
  CHUNK_SIZE,
  computeTransferMetrics,
  decodeBinaryChunk,
  encodeBinaryChunk,
  getChunkBounds,
  getChunkCount,
  getOptimalChunkSize,
  parseControlMessage,
  serializeControlMessage,
  type SpeedSample,
} from '../services/webrtc';

describe('webrtc protocol and chunking helpers', () => {
  it('computes chunk counts and bounds for 64KB chunks', () => {
    expect(CHUNK_SIZE).toBe(65536);
    expect(getChunkCount(0)).toBe(0);
    expect(getChunkCount(1)).toBe(1);
    expect(getChunkCount(CHUNK_SIZE)).toBe(1);
    expect(getChunkCount(CHUNK_SIZE + 1)).toBe(2);
    expect(getChunkCount(5 * 1024 * 1024)).toBe(80);

    expect(getChunkBounds(0, 80000)).toEqual({ start: 0, end: 65536 });
    expect(getChunkBounds(1, 80000)).toEqual({ start: 65536, end: 80000 });

    expect(getOptimalChunkSize(undefined)).toBe(65536);
    expect(getOptimalChunkSize(262144)).toBe(131072);
    expect(getOptimalChunkSize(65536)).toBe(65280);
  });

  it('round-trips binary chunk frames preserving fileId, chunkIndex, and bytes', () => {
    const payload = new Uint8Array([0, 1, 2, 127, 128, 255]);
    const encoded = encodeBinaryChunk('file-abc-123', 42, payload);
    const decoded = decodeBinaryChunk(encoded);

    expect(decoded.fileId).toBe('file-abc-123');
    expect(decoded.chunkIndex).toBe(42);
    expect(Array.from(decoded.payload)).toEqual([0, 1, 2, 127, 128, 255]);
  });

  it('rejects malformed or unsupported binary chunk frames', () => {
    expect(() => decodeBinaryChunk(new ArrayBuffer(3))).toThrow();

    const badVersion = new ArrayBuffer(8);
    new DataView(badVersion).setUint8(0, 99);
    expect(() => decodeBinaryChunk(badVersion)).toThrow();
  });

  it('serializes and parses valid control messages and rejects invalid ones', () => {
    const msg = {
      type: 'batch_offer' as const,
      batchId: 'b1',
      senderName: 'MacBook',
      senderKind: 'laptop' as const,
      files: [{ id: 'f1', name: 'photo.jpg', size: 12345, mimeType: 'image/jpeg' }],
    };

    const raw = serializeControlMessage(msg);
    expect(parseControlMessage(raw)).toEqual(msg);

    const textMsg = {
      type: 'text_drop' as const,
      id: 't1',
      text: 'https://hexdrop.app',
      createdAt: 1700000000000,
    };
    expect(parseControlMessage(serializeControlMessage(textMsg))).toEqual(textMsg);

    expect(parseControlMessage('not-json')).toBeNull();
    expect(parseControlMessage('{"type":"unknown_type"}')).toBeNull();
  });

  it('computes sliding-window transfer speed and ETA', () => {
    const samples: SpeedSample[] = [];
    const first = computeTransferMetrics(0, 10_000_000, samples, 1000);
    expect(first.speedBps).toBe(0);
    expect(first.etaSeconds).toBeNull();

    const second = computeTransferMetrics(5_000_000, 10_000_000, samples, 2000);
    expect(second.speedBps).toBe(5_000_000);
    expect(second.etaSeconds).toBe(1);

    const done = computeTransferMetrics(10_000_000, 10_000_000, samples, 3000);
    expect(done.etaSeconds).toBe(0);
  });
});
