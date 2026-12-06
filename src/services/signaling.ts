import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
  type Unsubscribe
} from 'firebase/firestore';
import type { DeviceIdentity, NearbyPeer } from '../types/hexdrop';
import { getFirestoreDb } from './firebase';

export interface SignalingCallbacks {
  onOffer: (sdp: RTCSessionDescriptionInit) => void;
  onAnswer: (sdp: RTCSessionDescriptionInit) => void;
  onIceCandidate: (candidate: RTCIceCandidateInit) => void;
  onPeerJoined?: (peer: DeviceIdentity) => void;
  onPeerLeft?: () => void;
  onError?: (message: string) => void;
}

export interface SignalingAdapter {
  createRoom: (pin: string, device: DeviceIdentity) => Promise<void>;
  joinRoom: (pin: string, device: DeviceIdentity) => Promise<DeviceIdentity | null>;
  sendOffer: (pin: string, sdp: RTCSessionDescriptionInit) => Promise<void>;
  sendAnswer: (pin: string, sdp: RTCSessionDescriptionInit) => Promise<void>;
  sendIceCandidate: (
    pin: string,
    role: 'host' | 'guest',
    candidate: RTCIceCandidateInit
  ) => Promise<void>;
  announcePresence: (device: DeviceIdentity, pin: string) => Promise<void>;
  removePresence: (deviceId: string) => Promise<void>;
  subscribeNearby: (deviceId: string, onPeers: (peers: NearbyPeer[]) => void) => () => void;
  refreshNearby?: () => Promise<void>;
  leaveRoom: (pin: string) => Promise<void>;
  destroy: () => void;
}

const NEARBY_MAX_DIFF_MS = 75 * 1000;
const NEARBY_SWEEP_INTERVAL_MS = 15 * 1000;
const IPIFY_TIMEOUT_MS = 4500;

function createSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const rand = Math.random().toString(36).slice(2, 12);
  return `${Date.now().toString(36)}-${rand}`;
}

async function hashString(input: string): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const encoded = new TextEncoder().encode(input);
      const digest = await crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {
    void 0;
  }
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}

export function normalizeIpForDiscovery(ip: string): string {
  const cleaned = ip.trim().toLowerCase();
  const v4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.\d{1,3}$/.exec(cleaned);
  if (v4Match) {
    return `v4:${v4Match[1]}.${v4Match[2]}.${v4Match[3]}`;
  }
  if (cleaned.includes(':')) {
    const groups = cleaned.split(':').filter((part) => part.length > 0);
    if (groups.length >= 3) {
      return `v6:${groups.slice(0, 3).join(':')}`;
    }
    return `v6:${cleaned}`;
  }
  return cleaned;
}

async function fetchJsonIp(endpoint: string): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), IPIFY_TIMEOUT_MS);
  try {
    const response = await fetch(endpoint, {
      signal: controller.signal,
      cache: 'no-store'
    });
    if (!response.ok) {
      return null;
    }
    const data = (await response.json()) as { ip?: string };
    return data.ip ? data.ip.trim() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchCloudflareTraceIp(endpoint: string): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), IPIFY_TIMEOUT_MS);
  try {
    const response = await fetch(endpoint, {
      signal: controller.signal,
      cache: 'no-store'
    });
    if (!response.ok) {
      return null;
    }
    const text = await response.text();
    const match = /^ip=([^\s\r\n]+)$/m.exec(text);
    return match ? match[1].trim() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchPlainTextIp(endpoint: string): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), IPIFY_TIMEOUT_MS);
  try {
    const response = await fetch(endpoint, {
      signal: controller.signal,
      cache: 'no-store'
    });
    if (!response.ok) {
      return null;
    }
    const text = (await response.text()).trim();
    return text.length > 0 && text.length <= 64 ? text : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchPublicIpHash(): Promise<string | null> {
  const ip =
    (await fetchCloudflareTraceIp('https://1.1.1.1/cdn-cgi/trace')) ??
    (await fetchJsonIp('https://api4.ipify.org?format=json')) ??
    (await fetchPlainTextIp('https://ipv4.icanhazip.com')) ??
    (await fetchJsonIp('https://api.ipify.org?format=json'));
  if (!ip) {
    return null;
  }
  return await hashString(normalizeIpForDiscovery(ip));
}

function serializeCandidate(c: RTCIceCandidateInit): RTCIceCandidateInit {
  return {
    candidate: c.candidate ?? '',
    sdpMid: c.sdpMid ?? null,
    sdpMLineIndex: c.sdpMLineIndex ?? null,
    usernameFragment: c.usernameFragment ?? null
  };
}

function toMillis(value: Timestamp | number | null | undefined): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (value && typeof (value as Timestamp).toMillis === 'function') {
    return (value as Timestamp).toMillis();
  }
  return null;
}

function isPermissionDenied(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    (err as { code?: string }).code === 'permission-denied'
  );
}

interface SessionSdp extends RTCSessionDescriptionInit {
  sessionId?: string;
}

interface NearbyDocSnapshot {
  id: string;
  pin: string;
  name: string;
  kind: DeviceIdentity['kind'];
  updatedAt?: Timestamp | number | null;
}

export class FirestoreSignalingAdapter implements SignalingAdapter {
  private callbacks: SignalingCallbacks;
  private roomUnsub: Unsubscribe | null = null;
  private candidatesUnsub: Unsubscribe | null = null;
  private nearbyUnsub: Unsubscribe | null = null;
  private nearbySweepTimer: ReturnType<typeof setInterval> | null = null;
  private latestNearbyDocs: NearbyDocSnapshot[] = [];
  private lastOwnServerMs: number | null = null;
  private peerFreshness = new Map<string, { serverMs: number; localMs: number }>();
  private nearbyActive = false;
  private nearbyDeviceId: string | null = null;
  private nearbyOnPeers: ((peers: NearbyPeer[]) => void) | null = null;
  private subscribedIpHash: string | null = null;
  private ipHashPromise: Promise<string | null> | null = null;
  private activeSessionId = '';
  private activeRole: 'host' | 'guest' | null = null;
  private lastOfferSdp: string | null = null;
  private lastAnswerSdp: string | null = null;
  private hostJoining = false;
  private seenPeerId: string | null = null;
  private seenCandidateIds = new Set<string>();

  constructor(callbacks: SignalingCallbacks) {
    this.callbacks = callbacks;
  }

  private getDb() {
    const db = getFirestoreDb();
    if (!db) {
      throw new Error('Firebase Firestore is not configured');
    }
    return db;
  }

  async refreshIpHash(): Promise<string | null> {
    if (!this.ipHashPromise) {
      this.ipHashPromise = fetchPublicIpHash().finally(() => {
        this.ipHashPromise = null;
      });
    }
    const nextHash = await this.ipHashPromise;
    if (nextHash && nextHash !== this.subscribedIpHash && this.nearbyActive) {
      this.attachNearbyListener(nextHash);
    }
    return nextHash;
  }

  private clearNearbyState(): void {
    if (this.nearbyUnsub) {
      this.nearbyUnsub();
      this.nearbyUnsub = null;
    }
    if (this.nearbySweepTimer) {
      clearInterval(this.nearbySweepTimer);
      this.nearbySweepTimer = null;
    }
    this.latestNearbyDocs = [];
    this.lastOwnServerMs = null;
    this.peerFreshness.clear();
  }

  private emitFilteredNearbyPeers(): void {
    if (!this.nearbyActive || !this.nearbyDeviceId || !this.nearbyOnPeers) {
      return;
    }
    const deviceId = this.nearbyDeviceId;
    const docs = this.latestNearbyDocs;
    let ownServerMs: number | null = null;

    for (const item of docs) {
      if (item.id === deviceId) {
        const ms = toMillis(item.updatedAt);
        if (ms !== null) {
          ownServerMs = ms;
          this.lastOwnServerMs = ms;
        }
        break;
      }
    }

    if (ownServerMs === null) {
      ownServerMs = this.lastOwnServerMs;
    }

    if (ownServerMs === null) {
      return;
    }

    const now = Date.now();
    const presentIds = new Set<string>();
    const peers: NearbyPeer[] = [];

    for (const item of docs) {
      if (item.id === deviceId) continue;
      presentIds.add(item.id);
      const rawPeerMs = toMillis(item.updatedAt);
      const peerServerMs = rawPeerMs ?? ownServerMs;
      if (Math.abs(ownServerMs - peerServerMs) > NEARBY_MAX_DIFF_MS) {
        continue;
      }

      let tracked = this.peerFreshness.get(item.id);
      if (!tracked || tracked.serverMs !== peerServerMs) {
        tracked = { serverMs: peerServerMs, localMs: now };
        this.peerFreshness.set(item.id, tracked);
      }

      if (now - tracked.localMs > NEARBY_MAX_DIFF_MS) {
        continue;
      }

      peers.push({
        id: item.id,
        pin: item.pin,
        name: item.name,
        kind: item.kind,
        updatedAt: peerServerMs
      });
    }

    for (const key of this.peerFreshness.keys()) {
      if (!presentIds.has(key)) {
        this.peerFreshness.delete(key);
      }
    }

    this.nearbyOnPeers(peers);
  }

  private attachNearbyListener(ipHash: string): void {
    if (!this.nearbyActive || !this.nearbyDeviceId || !this.nearbyOnPeers) {
      return;
    }
    const db = getFirestoreDb();
    if (!db) return;

    this.clearNearbyState();
    this.subscribedIpHash = ipHash;

    const nearbyQuery = query(
      collection(db, 'nearby'),
      where('ipHash', '==', ipHash),
      limit(30)
    );
    this.nearbyUnsub = onSnapshot(
      nearbyQuery,
      (snap) => {
        this.latestNearbyDocs = snap.docs.map(
          (docSnap) => docSnap.data() as NearbyDocSnapshot
        );
        this.emitFilteredNearbyPeers();
      },
      (err) => {
        if (!isPermissionDenied(err)) {
          this.callbacks.onError?.(err.message);
        }
      }
    );

    this.nearbySweepTimer = setInterval(() => {
      this.emitFilteredNearbyPeers();
    }, NEARBY_SWEEP_INTERVAL_MS);
  }

  private clearRoomListeners(): void {
    if (this.roomUnsub) {
      this.roomUnsub();
      this.roomUnsub = null;
    }
    if (this.candidatesUnsub) {
      this.candidatesUnsub();
      this.candidatesUnsub = null;
    }
    this.lastOfferSdp = null;
    this.lastAnswerSdp = null;
    this.hostJoining = false;
    this.seenPeerId = null;
    this.seenCandidateIds.clear();
  }

  async createRoom(pin: string, device: DeviceIdentity): Promise<void> {
    const db = this.getDb();
    this.clearRoomListeners();
    const sessionId = createSessionId();
    this.activeSessionId = sessionId;
    this.activeRole = 'host';

    const roomRef = doc(db, 'rooms', pin);
    await setDoc(roomRef, {
      pin,
      sessionId,
      hostDevice: device,
      guestDevice: null,
      offer: null,
      answer: null,
      createdAt: serverTimestamp()
    });

    this.roomUnsub = onSnapshot(
      roomRef,
      (snap) => {
        if (!snap.exists()) {
          return;
        }
        const data = snap.data() as {
          sessionId?: string;
          guestDevice?: DeviceIdentity | null;
          offer?: SessionSdp | null;
          answer?: SessionSdp | null;
        };
        if (data.sessionId !== this.activeSessionId) {
          return;
        }
        if (!data.guestDevice) {
          this.hostJoining = false;
          if (this.seenPeerId) {
            this.seenPeerId = null;
            this.lastAnswerSdp = null;
            this.seenCandidateIds.clear();
            this.callbacks.onPeerLeft?.();
          }
        }
        const isFreshReconnect =
          Boolean(data.guestDevice) &&
          !data.offer &&
          !data.answer &&
          !this.hostJoining;
        if (data.guestDevice && (data.guestDevice.id !== this.seenPeerId || isFreshReconnect)) {
          this.seenPeerId = data.guestDevice.id;
          this.hostJoining = true;
          this.lastAnswerSdp = null;
          this.seenCandidateIds.clear();
          this.callbacks.onPeerJoined?.(data.guestDevice);
        }
        if (
          data.answer?.sdp &&
          (!data.answer.sessionId || data.answer.sessionId === this.activeSessionId) &&
          data.answer.sdp !== this.lastAnswerSdp
        ) {
          this.lastAnswerSdp = data.answer.sdp;
          this.callbacks.onAnswer({ type: data.answer.type, sdp: data.answer.sdp });
        }
      },
      (err) => {
        if (!isPermissionDenied(err)) {
          this.callbacks.onError?.(err.message);
        }
      }
    );

    const guestCandidatesRef = collection(db, 'rooms', pin, 'guestCandidates');
    this.candidatesUnsub = onSnapshot(
      guestCandidatesRef,
      (snap) => {
        for (const change of snap.docChanges()) {
          if (change.type !== 'added') continue;
          if (this.seenCandidateIds.has(change.doc.id)) continue;
          const data = change.doc.data() as {
            sessionId?: string;
            candidate?: RTCIceCandidateInit;
          };
          if (data.sessionId !== this.activeSessionId) continue;
          if (data.candidate) {
            this.seenCandidateIds.add(change.doc.id);
            this.callbacks.onIceCandidate(data.candidate);
          }
        }
      },
      (err) => {
        if (!isPermissionDenied(err)) {
          this.callbacks.onError?.(err.message);
        }
      }
    );
  }

  async joinRoom(pin: string, device: DeviceIdentity): Promise<DeviceIdentity | null> {
    const db = this.getDb();
    this.clearRoomListeners();
    const roomRef = doc(db, 'rooms', pin);
    const snap = await getDoc(roomRef);
    if (!snap.exists()) {
      throw new Error('Room not found');
    }
    const roomData = snap.data() as {
      sessionId?: string;
      hostDevice?: DeviceIdentity;
      guestDevice?: DeviceIdentity | null;
      offer?: SessionSdp | null;
      answer?: SessionSdp | null;
    };
    const sessionId = roomData.sessionId ?? '';
    this.activeSessionId = sessionId;
    this.activeRole = 'guest';

    if (roomData.guestDevice?.id === device.id && !roomData.offer && !roomData.answer) {
      await updateDoc(roomRef, {
        guestDevice: null,
        offer: null,
        answer: null
      });
    }

    await updateDoc(roomRef, {
      guestDevice: device,
      offer: null,
      answer: null
    });

    this.roomUnsub = onSnapshot(
      roomRef,
      (docSnap) => {
        if (!docSnap.exists()) {
          this.clearRoomListeners();
          this.callbacks.onPeerLeft?.();
          return;
        }
        const data = docSnap.data() as {
          sessionId?: string;
          offer?: SessionSdp | null;
        };
        if (data.sessionId && data.sessionId !== this.activeSessionId) {
          return;
        }
        if (
          data.offer?.sdp &&
          (!data.offer.sessionId || data.offer.sessionId === this.activeSessionId) &&
          data.offer.sdp !== this.lastOfferSdp
        ) {
          this.lastOfferSdp = data.offer.sdp;
          this.callbacks.onOffer({ type: data.offer.type, sdp: data.offer.sdp });
        }
      },
      (err) => {
        if (!isPermissionDenied(err)) {
          this.callbacks.onError?.(err.message);
        }
      }
    );

    const hostCandidatesRef = collection(db, 'rooms', pin, 'hostCandidates');
    this.candidatesUnsub = onSnapshot(
      hostCandidatesRef,
      (snap) => {
        for (const change of snap.docChanges()) {
          if (change.type !== 'added') continue;
          if (this.seenCandidateIds.has(change.doc.id)) continue;
          const data = change.doc.data() as {
            sessionId?: string;
            candidate?: RTCIceCandidateInit;
          };
          if (data.sessionId !== this.activeSessionId) continue;
          if (data.candidate) {
            this.seenCandidateIds.add(change.doc.id);
            this.callbacks.onIceCandidate(data.candidate);
          }
        }
      },
      (err) => {
        if (!isPermissionDenied(err)) {
          this.callbacks.onError?.(err.message);
        }
      }
    );

    return roomData.hostDevice ?? null;
  }

  async sendOffer(pin: string, sdp: RTCSessionDescriptionInit): Promise<void> {
    const db = this.getDb();
    this.hostJoining = false;
    await updateDoc(doc(db, 'rooms', pin), {
      offer: {
        type: sdp.type,
        sdp: sdp.sdp ?? '',
        sessionId: this.activeSessionId
      }
    });
  }

  async sendAnswer(pin: string, sdp: RTCSessionDescriptionInit): Promise<void> {
    const db = this.getDb();
    await updateDoc(doc(db, 'rooms', pin), {
      answer: {
        type: sdp.type,
        sdp: sdp.sdp ?? '',
        sessionId: this.activeSessionId
      }
    });
  }

  async sendIceCandidate(
    pin: string,
    role: 'host' | 'guest',
    candidate: RTCIceCandidateInit
  ): Promise<void> {
    const db = this.getDb();
    const subcol = role === 'host' ? 'hostCandidates' : 'guestCandidates';
    const candidateRef = doc(collection(db, 'rooms', pin, subcol));
    try {
      await setDoc(candidateRef, {
        sessionId: this.activeSessionId,
        candidate: serializeCandidate(candidate),
        createdAt: serverTimestamp()
      });
    } catch {
      return;
    }
  }

  async announcePresence(device: DeviceIdentity, pin: string): Promise<void> {
    const ipHash = await this.refreshIpHash();
    if (!ipHash) {
      return;
    }
    const db = this.getDb();
    await setDoc(doc(db, 'nearby', device.id), {
      id: device.id,
      pin,
      name: device.name,
      kind: device.kind,
      ipHash,
      updatedAt: serverTimestamp()
    });
  }

  async removePresence(deviceId: string): Promise<void> {
    const db = getFirestoreDb();
    if (!db) return;
    await deleteDoc(doc(db, 'nearby', deviceId)).catch(() => undefined);
  }

  async refreshNearby(): Promise<void> {
    await this.refreshIpHash();
  }

  subscribeNearby(deviceId: string, onPeers: (peers: NearbyPeer[]) => void): () => void {
    this.nearbyActive = true;
    this.nearbyDeviceId = deviceId;
    this.nearbyOnPeers = onPeers;

    void this.refreshIpHash().then((ipHash) => {
      if (this.nearbyActive && ipHash && !this.nearbyUnsub) {
        this.attachNearbyListener(ipHash);
      }
    });

    return () => {
      this.nearbyActive = false;
      this.nearbyDeviceId = null;
      this.nearbyOnPeers = null;
      this.subscribedIpHash = null;
      this.clearNearbyState();
    };
  }

  async leaveRoom(pin: string): Promise<void> {
    const role = this.activeRole;
    this.clearRoomListeners();
    this.activeSessionId = '';
    this.activeRole = null;
    const db = getFirestoreDb();
    if (!db || !pin) return;
    if (role === 'host') {
      await deleteDoc(doc(db, 'rooms', pin)).catch(() => undefined);
    } else if (role === 'guest') {
      await updateDoc(doc(db, 'rooms', pin), {
        guestDevice: null
      }).catch(() => undefined);
    }
  }

  destroy(): void {
    this.clearRoomListeners();
    this.nearbyActive = false;
    this.nearbyDeviceId = null;
    this.nearbyOnPeers = null;
    this.subscribedIpHash = null;
    this.clearNearbyState();
    this.activeSessionId = '';
    this.activeRole = null;
  }
}
