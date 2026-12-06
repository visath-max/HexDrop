import type {
  ConnectionRoute,
  ControlMessage,
  DeviceIdentity,
  GameMessage,
  IncomingFileMeta
} from '../types/hexdrop';

export const CHUNK_SIZE = 65536;
export const READ_BLOCK_SIZE = 4 * 1024 * 1024;
export const BUFFERED_AMOUNT_LOW_THRESHOLD = 1024 * 1024;
export const MAX_BUFFERED_AMOUNT = 4 * 1024 * 1024;
const STREAM_TO_DISK_THRESHOLD = 64 * 1024 * 1024;
const OPFS_FLUSH_BYTES = 2 * 1024 * 1024;

function buildIceServers(): RTCIceServer[] {
  const servers: RTCIceServer[] = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' }
  ];

  const customTurnUrls = (import.meta.env?.VITE_TURN_URLS as string | undefined)?.trim();
  const customTurnUser = (import.meta.env?.VITE_TURN_USERNAME as string | undefined)?.trim();
  const customTurnPass = (import.meta.env?.VITE_TURN_CREDENTIAL as string | undefined)?.trim();

  if (customTurnUrls) {
    const urls = customTurnUrls
      .split(',')
      .map((u) => u.trim())
      .filter(Boolean);
    if (urls.length > 0) {
      servers.push({
        urls,
        ...(customTurnUser ? { username: customTurnUser } : {}),
        ...(customTurnPass ? { credential: customTurnPass } : {})
      });
    }
  }

  return servers;
}

export const RTC_CONFIG: RTCConfiguration = {
  iceServers: buildIceServers(),
  iceCandidatePoolSize: 2
};

const FRAME_VERSION = 1;
const PROGRESS_THROTTLE_MS = 150;
const SPEED_WINDOW_MS = 2000;
const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

export interface SpeedSample {
  time: number;
  bytes: number;
}

export function getChunkCount(totalSize: number, chunkSize = CHUNK_SIZE): number {
  if (totalSize <= 0 || chunkSize <= 0) {
    return 0;
  }
  return Math.ceil(totalSize / chunkSize);
}

export function getChunkBounds(
  chunkIndex: number,
  totalSize: number,
  chunkSize = CHUNK_SIZE
): { start: number; end: number } {
  const start = Math.max(0, chunkIndex * chunkSize);
  const end = Math.min(totalSize, start + chunkSize);
  return { start, end };
}

export function getOptimalChunkSize(maxMessageSize?: number | null): number {
  if (!maxMessageSize || !Number.isFinite(maxMessageSize) || maxMessageSize <= 0) {
    return CHUNK_SIZE;
  }
  const safeLimit = Math.max(16384, Math.floor(maxMessageSize) - 256);
  return Math.min(131072, safeLimit);
}

export function encodeBinaryChunkWithIdBytes(
  idBytes: Uint8Array,
  chunkIndex: number,
  payloadBytes: Uint8Array
): ArrayBuffer {
  const headerSize = 6 + idBytes.byteLength;
  const buffer = new ArrayBuffer(headerSize + payloadBytes.byteLength);
  const view = new DataView(buffer);
  const out = new Uint8Array(buffer);

  view.setUint8(0, FRAME_VERSION);
  view.setUint8(1, idBytes.byteLength);
  view.setUint32(2, chunkIndex, false);
  out.set(idBytes, 6);
  out.set(payloadBytes, headerSize);
  return buffer;
}

export function encodeBinaryChunk(
  fileId: string,
  chunkIndex: number,
  payload: ArrayBuffer | Uint8Array
): ArrayBuffer {
  const idBytes = textEncoder.encode(fileId);
  const payloadBytes = payload instanceof Uint8Array ? payload : new Uint8Array(payload);
  return encodeBinaryChunkWithIdBytes(idBytes, chunkIndex, payloadBytes);
}

export function decodeBinaryChunk(frame: ArrayBuffer): {
  fileId: string;
  chunkIndex: number;
  payload: Uint8Array;
} {
  if (frame.byteLength < 6) {
    throw new Error('Binary chunk frame too short');
  }
  const view = new DataView(frame);
  const version = view.getUint8(0);
  if (version !== FRAME_VERSION) {
    throw new Error(`Unsupported binary frame version: ${version}`);
  }
  const idLen = view.getUint8(1);
  if (frame.byteLength < 6 + idLen) {
    throw new Error('Malformed binary chunk frame');
  }
  const chunkIndex = view.getUint32(2, false);
  const bytes = new Uint8Array(frame);
  const fileId = textDecoder.decode(bytes.subarray(6, 6 + idLen));
  const payload = bytes.subarray(6 + idLen);
  return { fileId, chunkIndex, payload };
}

export function serializeControlMessage(msg: ControlMessage): string {
  return JSON.stringify(msg);
}

export function parseControlMessage(raw: string): ControlMessage | null {
  try {
    const parsed = JSON.parse(raw) as ControlMessage;
    if (!parsed || typeof parsed !== 'object' || typeof parsed.type !== 'string') {
      return null;
    }
    switch (parsed.type) {
      case 'batch_offer':
      case 'batch_accept':
      case 'batch_decline':
      case 'file_start':
      case 'file_done':
      case 'text_drop':
      case 'cancel_transfer':
      case 'device_hello':
        return parsed;
      default:
        return null;
    }
  } catch {
    return null;
  }
}

export function computeTransferMetrics(
  bytesTransferred: number,
  totalBytes: number,
  samples: SpeedSample[],
  now = Date.now()
): { speedBps: number; etaSeconds: number | null } {
  samples.push({ time: now, bytes: bytesTransferred });
  const cutoff = now - SPEED_WINDOW_MS;
  while (samples.length > 2 && samples[0].time < cutoff) {
    samples.shift();
  }

  let speedBps = 0;
  if (samples.length >= 2) {
    const first = samples[0];
    const last = samples[samples.length - 1];
    const elapsedSec = (last.time - first.time) / 1000;
    const deltaBytes = last.bytes - first.bytes;
    if (elapsedSec > 0 && deltaBytes > 0) {
      speedBps = deltaBytes / elapsedSec;
    }
  }

  let etaSeconds: number | null = null;
  if (totalBytes > 0 && bytesTransferred >= totalBytes) {
    etaSeconds = 0;
  } else if (speedBps > 0 && totalBytes > bytesTransferred) {
    etaSeconds = (totalBytes - bytesTransferred) / speedBps;
  }

  return { speedBps, etaSeconds };
}

export interface HexDropPeerCallbacks {
  onConnectionStateChange: (state: 'connecting' | 'connected' | 'disconnected' | 'failed') => void;
  onConnectionRouteChange?: (route: ConnectionRoute) => void;
  onIceCandidate: (candidate: RTCIceCandidateInit) => void;
  onPeerHello: (device: DeviceIdentity) => void;
  onBatchOffer: (offer: Extract<ControlMessage, { type: 'batch_offer' }>) => void;
  onBatchDecision: (batchId: string, accepted: boolean) => void;
  onTransferProgress: (
    transferId: string,
    bytesTransferred: number,
    speedBps: number,
    etaSeconds: number | null
  ) => void;
  onFileCompleted: (transferId: string, blob?: Blob) => void;
  onTransferCancelled: (transferId: string) => void;
  onTransferError: (transferId: string, message: string) => void;
  onTextReceived: (msg: Extract<ControlMessage, { type: 'text_drop' }>) => void;
  onGameMessage?: (msg: GameMessage) => void;
}

export interface OutgoingFileEntry {
  id: string;
  file: File;
  previewDataUrl?: string;
}

interface OpfsWritableLike {
  write: (data: Uint8Array | ArrayBuffer | Blob | string) => Promise<void>;
  close: () => Promise<void>;
  abort?: () => Promise<void>;
}

interface OpfsFileHandleLike {
  createWritable?: () => Promise<OpfsWritableLike>;
  getFile: () => Promise<File>;
}

interface OpfsDirHandleLike {
  getFileHandle: (name: string, options?: { create?: boolean }) => Promise<OpfsFileHandleLike>;
  removeEntry: (name: string) => Promise<void>;
  entries?: () => AsyncIterableIterator<[string, unknown]>;
}

interface IncomingFileAccumulator {
  meta: IncomingFileMeta;
  chunks: Uint8Array[];
  writeBuffer: Uint8Array[];
  writeBufferBytes: number;
  receivedBytes: number;
  samples: SpeedSample[];
  lastEmitAt: number;
  opfsName?: string;
  opfsHandle?: OpfsFileHandleLike;
  writable?: OpfsWritableLike | null;
  writeChain?: Promise<void>;
}

async function getOpfsRoot(): Promise<OpfsDirHandleLike | null> {
  try {
    const storage = navigator.storage as unknown as {
      getDirectory?: () => Promise<OpfsDirHandleLike>;
    };
    if (typeof storage?.getDirectory === 'function') {
      return await storage.getDirectory();
    }
  } catch {
    return null;
  }
  return null;
}

async function cleanupStaleOpfsFiles(): Promise<void> {
  const root = await getOpfsRoot();
  if (!root || typeof root.entries !== 'function') {
    return;
  }
  try {
    for await (const [name] of root.entries()) {
      if (name.startsWith('hexdrop-rx-')) {
        await root.removeEntry(name).catch(() => undefined);
      }
    }
  } catch {
    return;
  }
}

async function abortAccumulatorStream(acc: IncomingFileAccumulator): Promise<void> {
  try {
    if (acc.writeChain) {
      await acc.writeChain.catch(() => undefined);
    }
    if (acc.writable) {
      if (typeof acc.writable.abort === 'function') {
        await acc.writable.abort().catch(() => undefined);
      } else {
        await acc.writable.close().catch(() => undefined);
      }
      acc.writable = null;
    }
    if (acc.opfsName) {
      const root = await getOpfsRoot();
      await root?.removeEntry(acc.opfsName).catch(() => undefined);
    }
  } catch {
    return;
  }
}

export class HexDropPeer {
  private pc: RTCPeerConnection;
  private dc: RTCDataChannel | null = null;
  private gameDc: RTCDataChannel | null = null;
  private activeIncomingFileId: string | null = null;
  private sendQueueChain: Promise<void> = Promise.resolve();
  private localDevice: DeviceIdentity;
  private callbacks: HexDropPeerCallbacks;
  private queuedCandidates: RTCIceCandidateInit[] = [];
  private pendingBatchResolvers = new Map<string, (accepted: boolean) => void>();
  private incomingFiles = new Map<string, IncomingFileAccumulator>();
  private cancelledIds = new Set<string>();
  private bufferWaiters = new Set<() => void>();
  private disconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private routeTimer: ReturnType<typeof setTimeout> | null = null;
  private closed = false;

  constructor(localDevice: DeviceIdentity, callbacks: HexDropPeerCallbacks) {
    this.localDevice = localDevice;
    this.callbacks = callbacks;
    this.pc = new RTCPeerConnection(RTC_CONFIG);
    void cleanupStaleOpfsFiles();

    this.pc.onicecandidate = (evt) => {
      if (evt.candidate) {
        this.callbacks.onIceCandidate(evt.candidate.toJSON());
      }
    };

    const clearDisconnectTimer = () => {
      if (this.disconnectTimer) {
        clearTimeout(this.disconnectTimer);
        this.disconnectTimer = null;
      }
    };

    this.pc.oniceconnectionstatechange = () => {
      const iceState = this.pc.iceConnectionState;
      if (iceState === 'connected' || iceState === 'completed') {
        clearDisconnectTimer();
      } else if (iceState === 'failed') {
        clearDisconnectTimer();
        this.callbacks.onConnectionStateChange('failed');
      }
    };

    this.pc.onconnectionstatechange = () => {
      const state = this.pc.connectionState;
      if (state === 'connecting') {
        clearDisconnectTimer();
        this.callbacks.onConnectionStateChange('connecting');
      } else if (state === 'connected') {
        clearDisconnectTimer();
      } else if (state === 'failed') {
        clearDisconnectTimer();
        this.callbacks.onConnectionStateChange('failed');
      } else if (state === 'closed') {
        clearDisconnectTimer();
        this.callbacks.onConnectionStateChange('disconnected');
      } else if (state === 'disconnected') {
        clearDisconnectTimer();
        this.disconnectTimer = setTimeout(() => {
          this.disconnectTimer = null;
          if (
            !this.closed &&
            (this.pc.connectionState === 'disconnected' ||
              this.pc.connectionState === 'failed' ||
              this.pc.connectionState === 'closed')
          ) {
            this.callbacks.onConnectionStateChange(
              this.pc.connectionState === 'failed' ? 'failed' : 'disconnected'
            );
          }
        }, 4500);
      }
    };
  }

  private async detectConnectionRoute(): Promise<void> {
    if (this.closed || typeof this.pc.getStats !== 'function') {
      return;
    }
    try {
      const stats = await this.pc.getStats();
      let selectedPairId: string | null = null;
      const candidates = new Map<string, string>();
      const pairs: Array<{
        id: string;
        state?: string;
        nominated?: boolean;
        localCandidateId?: string;
        remoteCandidateId?: string;
      }> = [];

      stats.forEach((report) => {
        const rec = report as unknown as Record<string, unknown>;
        if (rec.type === 'transport' && typeof rec.selectedCandidatePairId === 'string') {
          selectedPairId = rec.selectedCandidatePairId;
        } else if (
          (rec.type === 'local-candidate' || rec.type === 'remote-candidate') &&
          typeof rec.id === 'string' &&
          typeof rec.candidateType === 'string'
        ) {
          candidates.set(rec.id, rec.candidateType);
        } else if (rec.type === 'candidate-pair' && typeof rec.id === 'string') {
          pairs.push({
            id: rec.id,
            state: typeof rec.state === 'string' ? rec.state : undefined,
            nominated: Boolean(rec.nominated),
            localCandidateId:
              typeof rec.localCandidateId === 'string' ? rec.localCandidateId : undefined,
            remoteCandidateId:
              typeof rec.remoteCandidateId === 'string' ? rec.remoteCandidateId : undefined
          });
        }
      });

      const activePair =
        (selectedPairId ? pairs.find((p) => p.id === selectedPairId) : undefined) ??
        pairs.find((p) => p.state === 'succeeded' && p.nominated) ??
        pairs.find((p) => p.state === 'succeeded');

      if (!activePair) {
        return;
      }

      const localType = activePair.localCandidateId
        ? candidates.get(activePair.localCandidateId)
        : undefined;
      const remoteType = activePair.remoteCandidateId
        ? candidates.get(activePair.remoteCandidateId)
        : undefined;

      const route: ConnectionRoute =
        localType === 'relay' || remoteType === 'relay' ? 'relay' : 'direct';
      this.callbacks.onConnectionRouteChange?.(route);
    } catch {
      return;
    }
  }

  private attachDataChannel(channel: RTCDataChannel): void {
    this.dc = channel;
    channel.binaryType = 'arraybuffer';
    try {
      channel.bufferedAmountLowThreshold = BUFFERED_AMOUNT_LOW_THRESHOLD;
    } catch {
      channel.bufferedAmountLowThreshold = 512 * 1024;
    }

    const handleOpen = () => {
      if (this.closed || this.dc !== channel) {
        return;
      }
      this.sendControl({ type: 'device_hello', device: this.localDevice });
      this.callbacks.onConnectionStateChange('connected');
      void this.detectConnectionRoute();
      if (this.routeTimer) {
        clearTimeout(this.routeTimer);
      }
      this.routeTimer = setTimeout(() => {
        this.routeTimer = null;
        void this.detectConnectionRoute();
      }, 1500);
    };

    if (channel.readyState === 'open') {
      handleOpen();
    } else {
      channel.onopen = handleOpen;
    }

    channel.onclose = () => {
      this.flushBufferWaiters();
      this.callbacks.onConnectionStateChange('disconnected');
    };

    channel.onerror = () => {
      this.flushBufferWaiters();
    };

    channel.onbufferedamountlow = () => {
      this.flushBufferWaiters();
    };

    channel.onmessage = (evt) => {
      if (typeof evt.data === 'string') {
        const msg = parseControlMessage(evt.data);
        if (msg) {
          this.handleControlMessage(msg);
        }
        return;
      }
      if (evt.data instanceof ArrayBuffer) {
        this.handleBinaryFrame(evt.data);
        return;
      }
      if (evt.data instanceof Blob) {
        void evt.data.arrayBuffer().then((buf) => this.handleBinaryFrame(buf));
      }
    };
  }

  private flushBufferWaiters(): void {
    for (const wake of this.bufferWaiters) {
      wake();
    }
    this.bufferWaiters.clear();
  }

  private waitForBufferDrain(): Promise<void> {
    if (!this.dc || this.dc.readyState !== 'open') {
      return Promise.reject(new Error('Data channel is closed'));
    }
    if (this.dc.bufferedAmount < MAX_BUFFERED_AMOUNT) {
      return Promise.resolve();
    }
    return new Promise<void>((resolve, reject) => {
      let settled = false;
      const onWake = () => {
        if (settled) return;
        settled = true;
        clearTimeout(fallbackTimer);
        if (this.closed || !this.dc || this.dc.readyState !== 'open') {
          reject(new Error('Data channel closed during transfer'));
        } else {
          resolve();
        }
      };
      const fallbackTimer = setTimeout(() => {
        this.bufferWaiters.delete(onWake);
        onWake();
      }, 20);
      this.bufferWaiters.add(onWake);
    });
  }

  private attachGameChannel(channel: RTCDataChannel): void {
    this.gameDc = channel;
    channel.onmessage = (evt) => {
      if (typeof evt.data !== 'string') {
        return;
      }
      try {
        const parsed = JSON.parse(evt.data) as GameMessage;
        if (parsed && typeof parsed === 'object' && typeof parsed.type === 'string') {
          this.callbacks.onGameMessage?.(parsed);
        }
      } catch {
        return;
      }
    };
    channel.onclose = () => {
      if (this.gameDc === channel) {
        this.gameDc = null;
      }
    };
  }

  sendGameMessage(msg: GameMessage): void {
    if (!this.gameDc || this.gameDc.readyState !== 'open') {
      return;
    }
    if (this.gameDc.bufferedAmount > 16384) {
      return;
    }
    try {
      this.gameDc.send(JSON.stringify(msg));
    } catch {
      return;
    }
  }

  private sendControl(msg: ControlMessage): void {
    if (!this.dc || this.dc.readyState !== 'open') {
      throw new Error('Not connected to peer');
    }
    this.dc.send(serializeControlMessage(msg));
  }

  private handleControlMessage(msg: ControlMessage): void {
    switch (msg.type) {
      case 'device_hello':
        this.callbacks.onPeerHello(msg.device);
        break;
      case 'batch_offer':
        this.callbacks.onBatchOffer(msg);
        break;
      case 'batch_accept': {
        const resolver = this.pendingBatchResolvers.get(msg.batchId);
        if (resolver) {
          this.pendingBatchResolvers.delete(msg.batchId);
          resolver(true);
        }
        this.callbacks.onBatchDecision(msg.batchId, true);
        break;
      }
      case 'batch_decline': {
        const resolver = this.pendingBatchResolvers.get(msg.batchId);
        if (resolver) {
          this.pendingBatchResolvers.delete(msg.batchId);
          resolver(false);
        }
        this.callbacks.onBatchDecision(msg.batchId, false);
        break;
      }
      case 'file_start': {
        this.activeIncomingFileId = msg.fileId;
        const startingAcc = this.incomingFiles.get(msg.fileId);
        if (startingAcc) {
          this.callbacks.onTransferProgress(msg.fileId, startingAcc.receivedBytes, 0, null);
        }
        break;
      }
      case 'file_done': {
        if (this.activeIncomingFileId === msg.fileId) {
          this.activeIncomingFileId = null;
        }
        const acc = this.incomingFiles.get(msg.fileId);
        this.incomingFiles.delete(msg.fileId);
        if (!acc || this.cancelledIds.has(msg.fileId)) {
          if (acc) {
            void abortAccumulatorStream(acc);
          }
          return;
        }
        void this.finalizeIncomingFile(msg.fileId, acc);
        break;
      }
      case 'text_drop':
        this.callbacks.onTextReceived(msg);
        break;
      case 'cancel_transfer': {
        this.cancelledIds.add(msg.transferId);
        if (this.activeIncomingFileId === msg.transferId) {
          this.activeIncomingFileId = null;
        }
        const cancelledAcc = this.incomingFiles.get(msg.transferId);
        this.incomingFiles.delete(msg.transferId);
        if (cancelledAcc) {
          void abortAccumulatorStream(cancelledAcc);
        }
        this.flushBufferWaiters();
        this.callbacks.onTransferCancelled(msg.transferId);
        break;
      }
    }
  }

  private flushOpfsWriteBuffer(fileId: string, acc: IncomingFileAccumulator): void {
    if (!acc.writeChain || acc.writeBuffer.length === 0) {
      return;
    }
    const batch = acc.writeBuffer;
    acc.writeBuffer = [];
    acc.writeBufferBytes = 0;
    acc.writeChain = acc.writeChain.then(async () => {
      if (this.cancelledIds.has(fileId)) {
        return;
      }
      if (acc.writable) {
        await acc.writable.write(new Blob(batch as BlobPart[]));
      } else {
        for (const chunk of batch) {
          acc.chunks.push(chunk);
        }
      }
    });
  }

  private async finalizeIncomingFile(
    fileId: string,
    acc: IncomingFileAccumulator
  ): Promise<void> {
    try {
      this.flushOpfsWriteBuffer(fileId, acc);
      if (acc.writeChain) {
        await acc.writeChain;
      }
      if (this.cancelledIds.has(fileId)) {
        await abortAccumulatorStream(acc);
        return;
      }
      let finalBlob: Blob;
      if (acc.writable && acc.opfsHandle) {
        await acc.writable.close();
        acc.writable = null;
        const diskFile = await acc.opfsHandle.getFile();
        finalBlob = diskFile;
      } else {
        finalBlob = new Blob(acc.chunks as BlobPart[], {
          type: acc.meta.mimeType || 'application/octet-stream'
        });
      }
      this.callbacks.onTransferProgress(fileId, acc.meta.size, 0, 0);
      this.callbacks.onFileCompleted(fileId, finalBlob);
    } catch (err) {
      await abortAccumulatorStream(acc);
      this.callbacks.onTransferError(
        fileId,
        err instanceof Error ? err.message : 'Failed to save received file'
      );
    }
  }

  private handleBinaryFrame(frame: ArrayBuffer): void {
    let fileId = this.activeIncomingFileId;
    let payload: Uint8Array;

    if (fileId && this.incomingFiles.has(fileId)) {
      payload = new Uint8Array(frame);
    } else {
      try {
        const decoded = decodeBinaryChunk(frame);
        fileId = decoded.fileId;
        payload = decoded.payload;
      } catch {
        return;
      }
    }

    if (!fileId || this.cancelledIds.has(fileId)) {
      return;
    }
    const acc = this.incomingFiles.get(fileId);
    if (!acc) {
      return;
    }

    if (acc.writeChain) {
      acc.writeBuffer.push(payload);
      acc.writeBufferBytes += payload.byteLength;
      if (acc.writeBufferBytes >= OPFS_FLUSH_BYTES) {
        this.flushOpfsWriteBuffer(fileId, acc);
      }
    } else {
      acc.chunks.push(payload);
    }
    acc.receivedBytes += payload.byteLength;

    const now = Date.now();
    if (now - acc.lastEmitAt >= PROGRESS_THROTTLE_MS || acc.receivedBytes >= acc.meta.size) {
      acc.lastEmitAt = now;
      const { speedBps, etaSeconds } = computeTransferMetrics(
        acc.receivedBytes,
        acc.meta.size,
        acc.samples,
        now
      );
      this.callbacks.onTransferProgress(fileId, acc.receivedBytes, speedBps, etaSeconds);
    }
  }

  private waitForInitialIce(timeoutMs = 650): Promise<void> {
    if (this.closed || this.pc.iceGatheringState === 'complete') {
      return Promise.resolve();
    }
    return new Promise<void>((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        this.pc.removeEventListener('icegatheringstatechange', onState);
        resolve();
      };
      const onState = () => {
        if (this.pc.iceGatheringState === 'complete') {
          finish();
        }
      };
      const timer = setTimeout(finish, timeoutMs);
      this.pc.addEventListener('icegatheringstatechange', onState);
    });
  }

  async createOffer(): Promise<RTCSessionDescriptionInit> {
    const gameChannel = this.pc.createDataChannel('hexdrop-game', { ordered: true });
    this.attachGameChannel(gameChannel);
    const channel = this.pc.createDataChannel('hexdrop', { ordered: true });
    this.attachDataChannel(channel);
    const offer = await this.pc.createOffer();
    await this.pc.setLocalDescription(offer);
    await this.waitForInitialIce();
    return this.pc.localDescription ?? offer;
  }

  async acceptAnswer(sdp: RTCSessionDescriptionInit): Promise<void> {
    if (this.closed || this.pc.signalingState !== 'have-local-offer') {
      return;
    }
    await this.pc.setRemoteDescription(sdp);
    await this.flushQueuedCandidates();
  }

  async acceptOfferAndCreateAnswer(
    sdp: RTCSessionDescriptionInit
  ): Promise<RTCSessionDescriptionInit> {
    if (this.closed) {
      throw new Error('Peer connection closed');
    }
    if (this.pc.signalingState !== 'stable' && this.pc.localDescription) {
      return this.pc.localDescription;
    }
    this.pc.ondatachannel = (evt) => {
      if (evt.channel.label === 'hexdrop-game') {
        this.attachGameChannel(evt.channel);
      } else {
        this.attachDataChannel(evt.channel);
      }
    };
    await this.pc.setRemoteDescription(sdp);
    await this.flushQueuedCandidates();
    const answer = await this.pc.createAnswer();
    await this.pc.setLocalDescription(answer);
    await this.waitForInitialIce();
    return this.pc.localDescription ?? answer;
  }

  async addIceCandidate(candidate: RTCIceCandidateInit): Promise<void> {
    if (!this.pc.remoteDescription) {
      this.queuedCandidates.push(candidate);
      return;
    }
    await this.pc.addIceCandidate(candidate).catch(() => undefined);
  }

  private async flushQueuedCandidates(): Promise<void> {
    const pending = this.queuedCandidates.splice(0);
    for (const c of pending) {
      await this.pc.addIceCandidate(c).catch(() => undefined);
    }
  }

  respondToBatch(batchId: string, accept: boolean, files: IncomingFileMeta[] = []): void {
    if (accept) {
      const now = Date.now();
      for (const meta of files) {
        if (this.cancelledIds.has(meta.id)) continue;
        const acc: IncomingFileAccumulator = {
          meta,
          chunks: [],
          writeBuffer: [],
          writeBufferBytes: 0,
          receivedBytes: 0,
          samples: [{ time: now, bytes: 0 }],
          lastEmitAt: 0
        };
        if (meta.size >= STREAM_TO_DISK_THRESHOLD) {
          const safeId = meta.id.replace(/[^a-zA-Z0-9_-]/g, '');
          const opfsName = `hexdrop-rx-${safeId || Date.now().toString(36)}`;
          acc.opfsName = opfsName;
          acc.writeChain = (async () => {
            const root = await getOpfsRoot();
            if (!root) {
              acc.writable = null;
              return;
            }
            try {
              const handle = await root.getFileHandle(opfsName, { create: true });
              if (typeof handle.createWritable === 'function') {
                acc.opfsHandle = handle;
                acc.writable = await handle.createWritable();
              } else {
                acc.writable = null;
              }
            } catch {
              acc.writable = null;
            }
          })();
        }
        this.incomingFiles.set(meta.id, acc);
      }
      this.sendControl({ type: 'batch_accept', batchId });
    } else {
      this.sendControl({ type: 'batch_decline', batchId });
    }
  }

  async sendBatch(batchId: string, entries: OutgoingFileEntry[]): Promise<void> {
    const filesMeta: IncomingFileMeta[] = entries.map((entry) => ({
      id: entry.id,
      name: entry.file.name,
      size: entry.file.size,
      mimeType: entry.file.type || 'application/octet-stream',
      previewDataUrl: entry.previewDataUrl
    }));

    const decisionPromise = new Promise<boolean>((resolve) => {
      this.pendingBatchResolvers.set(batchId, resolve);
    });

    this.sendControl({
      type: 'batch_offer',
      batchId,
      senderName: this.localDevice.name,
      senderKind: this.localDevice.kind,
      files: filesMeta
    });

    const accepted = await decisionPromise;
    if (!accepted || this.closed) {
      return;
    }

    const runSequential = this.sendQueueChain.then(async () => {
      for (const entry of entries) {
        if (this.closed) break;
        if (this.cancelledIds.has(entry.id)) {
          continue;
        }
        try {
          await this.sendSingleFile(entry.id, entry.file);
        } catch (err) {
          if (!this.cancelledIds.has(entry.id)) {
            this.callbacks.onTransferError(
              entry.id,
              err instanceof Error ? err.message : 'File transfer failed'
            );
          }
        }
      }
    });
    this.sendQueueChain = runSequential.catch(() => undefined);
    await runSequential;
  }

  private async sendSingleFile(fileId: string, file: File): Promise<void> {
    const totalSize = file.size;
    const chunkSize = getOptimalChunkSize(this.pc.sctp?.maxMessageSize);
    const samples: SpeedSample[] = [{ time: Date.now(), bytes: 0 }];
    let bytesSent = 0;
    let lastEmitAt = 0;

    this.sendControl({ type: 'file_start', fileId });
    this.callbacks.onTransferProgress(fileId, 0, 0, null);

    let nextBlockPromise: Promise<ArrayBuffer> | null =
      totalSize > 0 ? file.slice(0, Math.min(totalSize, READ_BLOCK_SIZE)).arrayBuffer() : null;

    for (let blockStart = 0; blockStart < totalSize; blockStart += READ_BLOCK_SIZE) {
      if (this.closed) {
        throw new Error('Connection closed');
      }
      if (this.cancelledIds.has(fileId)) {
        return;
      }

      const blockBuffer = await (nextBlockPromise ??
        file.slice(blockStart, Math.min(totalSize, blockStart + READ_BLOCK_SIZE)).arrayBuffer());
      const nextStart = blockStart + READ_BLOCK_SIZE;
      nextBlockPromise =
        nextStart < totalSize
          ? file.slice(nextStart, Math.min(totalSize, nextStart + READ_BLOCK_SIZE)).arrayBuffer()
          : null;

      if (this.cancelledIds.has(fileId)) {
        return;
      }
      const blockBytes = new Uint8Array(blockBuffer);

      for (let offset = 0; offset < blockBytes.byteLength; offset += chunkSize) {
        if (this.closed) {
          throw new Error('Connection closed');
        }
        if (this.cancelledIds.has(fileId)) {
          return;
        }
        while (
          this.dc &&
          this.dc.readyState === 'open' &&
          this.dc.bufferedAmount >= MAX_BUFFERED_AMOUNT
        ) {
          await this.waitForBufferDrain();
          if (this.cancelledIds.has(fileId)) {
            return;
          }
        }
        if (!this.dc || this.dc.readyState !== 'open') {
          throw new Error('Data channel closed');
        }

        const sliceEnd = Math.min(blockBytes.byteLength, offset + chunkSize);
        const payloadSlice = blockBytes.subarray(offset, sliceEnd);
        this.dc.send(payloadSlice);

        bytesSent += payloadSlice.byteLength;
        const now = Date.now();
        if (now - lastEmitAt >= PROGRESS_THROTTLE_MS || bytesSent >= totalSize) {
          lastEmitAt = now;
          const { speedBps, etaSeconds } = computeTransferMetrics(
            bytesSent,
            totalSize,
            samples,
            now
          );
          this.callbacks.onTransferProgress(fileId, bytesSent, speedBps, etaSeconds);
        }
      }
    }

    if (this.cancelledIds.has(fileId)) {
      return;
    }

    this.sendControl({ type: 'file_done', fileId });
    this.callbacks.onTransferProgress(fileId, totalSize, 0, 0);
    this.callbacks.onFileCompleted(fileId);
  }

  sendText(id: string, text: string, createdAt: number): void {
    this.sendControl({
      type: 'text_drop',
      id,
      text,
      createdAt
    });
  }

  cancelTransfer(transferId: string): void {
    this.cancelledIds.add(transferId);
    this.incomingFiles.delete(transferId);
    this.flushBufferWaiters();
    if (this.dc && this.dc.readyState === 'open') {
      try {
        this.sendControl({ type: 'cancel_transfer', transferId });
      } catch {
        return;
      }
    }
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    if (this.disconnectTimer) {
      clearTimeout(this.disconnectTimer);
      this.disconnectTimer = null;
    }
    if (this.routeTimer) {
      clearTimeout(this.routeTimer);
      this.routeTimer = null;
    }
    for (const [, resolve] of this.pendingBatchResolvers) {
      resolve(false);
    }
    this.pendingBatchResolvers.clear();
    for (const [, acc] of this.incomingFiles) {
      void abortAccumulatorStream(acc);
    }
    this.incomingFiles.clear();
    this.flushBufferWaiters();
    this.activeIncomingFileId = null;
    if (this.gameDc) {
      this.gameDc.onmessage = null;
      this.gameDc.onclose = null;
      this.gameDc.close();
      this.gameDc = null;
    }
    if (this.dc) {
      this.dc.onopen = null;
      this.dc.onclose = null;
      this.dc.onerror = null;
      this.dc.onmessage = null;
      this.dc.onbufferedamountlow = null;
      this.dc.close();
      this.dc = null;
    }
    this.pc.onicecandidate = null;
    this.pc.oniceconnectionstatechange = null;
    this.pc.onconnectionstatechange = null;
    this.pc.ondatachannel = null;
    this.pc.close();
  }
}
