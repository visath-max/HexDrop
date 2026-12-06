import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  ConnectionRoute,
  ConnectionState,
  DeviceIdentity,
  GameId,
  GameMessage,
  IncomingPrompt,
  NearbyPeer,
  TransferItem,
  UseHexDropResult
} from '../types/hexdrop';
import { getOrCreateDeviceIdentity, saveDeviceName } from '../utils/device';
import { playCompletionChime, playIncomingChime, triggerHaptic } from '../utils/feedback';
import { extractHttpUrl, generatePin, isValidPin } from '../utils/formatters';
import { createImageThumbnail } from '../utils/thumbnail';
import { isNfcSupported, scanPinNdef, writePinNdef } from '../services/nfc';
import { FirestoreSignalingAdapter, type SignalingAdapter } from '../services/signaling';
import { HexDropPeer, type OutgoingFileEntry } from '../services/webrtc';
import { useWakeLock } from './useWakeLock';

const PRESENCE_HEARTBEAT_MS = 15000;
const CONNECT_TIMEOUT_MS = 25000;

interface NetworkInformationLike extends EventTarget {
  addEventListener: (type: string, listener: EventListener) => void;
  removeEventListener: (type: string, listener: EventListener) => void;
}

interface NavigatorWithConnection {
  connection?: NetworkInformationLike;
}

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function parseInitialUrlParams(): { pin: string | null; sharedText: string | null } {
  if (typeof window === 'undefined') {
    return { pin: null, sharedText: null };
  }
  const params = new URLSearchParams(window.location.search);
  const rawPin = params.get('pin')?.trim() ?? '';
  const pin = isValidPin(rawPin) ? rawPin : null;

  const title = params.get('title')?.trim() ?? '';
  const text = params.get('text')?.trim() ?? '';
  const url = params.get('url')?.trim() ?? '';
  const parts: string[] = [];
  if (title && text !== title) {
    parts.push(title);
  }
  if (text) {
    parts.push(text);
  }
  if (url && !text.includes(url)) {
    parts.push(url);
  }
  const sharedText = parts.length > 0 ? parts.join('\n') : null;

  return { pin, sharedText };
}

function triggerBrowserDownload(url: string, filename: string): void {
  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } catch {
    return;
  }
}

export function useHexDrop(): UseHexDropResult {
  const initialParams = useMemo(() => parseInitialUrlParams(), []);

  const [device, setDevice] = useState<DeviceIdentity>(() => getOrCreateDeviceIdentity());
  const [myPin, setMyPin] = useState<string>(() => generatePin());
  const [connectionState, setConnectionState] = useState<ConnectionState>('idle');
  const [connectionRoute, setConnectionRoute] = useState<ConnectionRoute>(null);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [peerDevice, setPeerDevice] = useState<DeviceIdentity | null>(null);
  const [nearbyPeers, setNearbyPeers] = useState<NearbyPeer[]>([]);
  const [transfers, setTransfers] = useState<TransferItem[]>([]);
  const [incomingPrompt, setIncomingPrompt] = useState<IncomingPrompt | null>(null);
  const [nfcStatus, setNfcStatus] = useState<string | null>(null);
  const [isHost, setIsHost] = useState<boolean>(true);
  const [incomingGameInvite, setIncomingGameInvite] = useState<GameId | null>(null);
  const [activeGame, setActiveGame] = useState<GameId | null>(null);
  const [lastGameMessage, setLastGameMessage] = useState<GameMessage | null>(null);

  const nfcSupported = useMemo(() => isNfcSupported(), []);
  const roomUrl = useMemo(() => {
    if (typeof window === 'undefined') {
      return `/?pin=${myPin}`;
    }
    return `${window.location.origin}/?pin=${myPin}`;
  }, [myPin]);

  const deviceRef = useRef(device);
  deviceRef.current = device;
  const myPinRef = useRef(myPin);
  myPinRef.current = myPin;
  const connectionStateRef = useRef(connectionState);
  connectionStateRef.current = connectionState;

  const adapterRef = useRef<SignalingAdapter | null>(null);
  const peerRef = useRef<HexDropPeer | null>(null);
  const activeRoleRef = useRef<'host' | 'guest'>('host');
  const activePinRef = useRef<string>(myPin);
  const pendingBatchesRef = useRef(new Map<string, string[]>());
  const incomingPromptRef = useRef<IncomingPrompt | null>(null);
  incomingPromptRef.current = incomingPrompt;
  const objectUrlsRef = useRef(new Set<string>());
  const nfcCleanupRef = useRef<(() => void) | null>(null);
  const pendingSharedTextRef = useRef<string | null>(initialParams.sharedText);
  const autoConnectPinRef = useRef<string | null>(initialParams.pin);
  const nearbyUnsubRef = useRef<(() => void) | null>(null);
  const connectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const connectStageRef = useRef<string>('joining');

  const hasActiveTransfer = useMemo(
    () =>
      transfers.some(
        (t) =>
          t.status === 'transferring' ||
          t.status === 'pending_accept' ||
          t.status === 'queued'
      ),
    [transfers]
  );

  useWakeLock(hasActiveTransfer);

  const notifyCompletionFeedback = useCallback(() => {
    playCompletionChime();
    triggerHaptic(18);
  }, []);

  const notifyIncomingFeedback = useCallback(() => {
    playIncomingChime();
    triggerHaptic(12);
  }, []);

  const clearConnectTimer = useCallback(() => {
    if (connectTimerRef.current) {
      clearTimeout(connectTimerRef.current);
      connectTimerRef.current = null;
    }
  }, []);

  const destroyPeer = useCallback(() => {
    clearConnectTimer();
    if (peerRef.current) {
      peerRef.current.close();
      peerRef.current = null;
    }
    pendingBatchesRef.current.clear();
    setIncomingPrompt(null);
    setConnectionRoute(null);
    setIncomingGameInvite(null);
    setActiveGame(null);
    setLastGameMessage(null);
  }, [clearConnectTimer]);

  const createPeerInstance = useCallback(
    (role: 'host' | 'guest', pin: string): HexDropPeer => {
      destroyPeer();
      activeRoleRef.current = role;
      activePinRef.current = pin;
      setIsHost(role === 'host');

      const peer = new HexDropPeer(deviceRef.current, {
        onConnectionStateChange: (state) => {
          if (state === 'connected') {
            clearConnectTimer();
            setConnectionState('connected');
            setConnectionError(null);
            if (pendingSharedTextRef.current) {
              const textToShare = pendingSharedTextRef.current;
              pendingSharedTextRef.current = null;
              const id = createId();
              const createdAt = Date.now();
              try {
                peer.sendText(id, textToShare, createdAt);
                const detectedUrl = extractHttpUrl(textToShare);
                setTransfers((prev) => [
                  {
                    id,
                    kind: 'text',
                    name: detectedUrl ? detectedUrl : 'Shared note',
                    size: new TextEncoder().encode(textToShare).byteLength,
                    mimeType: 'text/plain',
                    direction: 'send',
                    status: 'completed',
                    bytesTransferred: new TextEncoder().encode(textToShare).byteLength,
                    speedBps: 0,
                    etaSeconds: 0,
                    textContent: textToShare,
                    createdAt
                  },
                  ...prev
                ]);
              } catch {
                void 0;
              }
            }
          } else if (state === 'connecting') {
            setConnectionState('connecting');
          } else if (state === 'failed') {
            clearConnectTimer();
            setConnectionState('error');
            setConnectionError(
              'Unable to connect directly over this network. Ensure both devices are on the same Wi-Fi or mobile hotspot.'
            );
          } else if (state === 'disconnected') {
            setPeerDevice(null);
            setConnectionRoute(null);
            setIncomingPrompt(null);
            setIncomingGameInvite(null);
            setActiveGame(null);
            setLastGameMessage(null);
            setTransfers((prev) =>
              prev.map((item) =>
                item.status === 'transferring' ||
                item.status === 'pending_accept' ||
                item.status === 'queued'
                  ? { ...item, status: 'cancelled', etaSeconds: null }
                  : item
              )
            );
            setConnectionState((prev) =>
              prev === 'connected'
                ? activeRoleRef.current === 'host'
                  ? 'hosting'
                  : 'idle'
                : prev
            );
          }
        },
        onConnectionRouteChange: (route) => {
          setConnectionRoute(route);
        },
        onIceCandidate: (candidate) => {
          const adapter = adapterRef.current;
          if (!adapter) return;
          void adapter
            .sendIceCandidate(activePinRef.current, activeRoleRef.current, candidate)
            .catch(() => undefined);
        },
        onPeerHello: (remoteDevice) => {
          setPeerDevice(remoteDevice);
        },
        onBatchOffer: (offer) => {
          setIncomingPrompt({
            batchId: offer.batchId,
            senderName: offer.senderName,
            senderKind: offer.senderKind,
            files: offer.files
          });
          const now = Date.now();
          const newItems: TransferItem[] = offer.files.map((f) => ({
            id: f.id,
            kind: 'file',
            name: f.name,
            size: f.size,
            mimeType: f.mimeType,
            direction: 'receive',
            status: 'pending_accept',
            bytesTransferred: 0,
            speedBps: 0,
            etaSeconds: null,
            previewDataUrl: f.previewDataUrl,
            createdAt: now
          }));
          setTransfers((prev) => [...newItems, ...prev]);
          notifyIncomingFeedback();
        },
        onBatchDecision: (batchId, accepted) => {
          const itemIds = pendingBatchesRef.current.get(batchId);
          pendingBatchesRef.current.delete(batchId);
          if (!itemIds) return;
          const idSet = new Set(itemIds);
          setTransfers((prev) =>
            prev.map((item) =>
              idSet.has(item.id)
                ? {
                    ...item,
                    status: accepted ? 'queued' : 'declined'
                  }
                : item
            )
          );
        },
        onTransferProgress: (transferId, bytesTransferred, speedBps, etaSeconds) => {
          setTransfers((prev) =>
            prev.map((item) =>
              item.id === transferId && item.status !== 'cancelled' && item.status !== 'completed'
                ? {
                    ...item,
                    status: 'transferring',
                    bytesTransferred,
                    speedBps,
                    etaSeconds
                  }
                : item
            )
          );
        },
        onFileCompleted: (transferId, blob) => {
          let downloadUrl: string | undefined;
          if (blob) {
            downloadUrl = URL.createObjectURL(blob);
            objectUrlsRef.current.add(downloadUrl);
          }
          setTransfers((prev) =>
            prev.map((item) => {
              if (item.id !== transferId) return item;
              if (downloadUrl) {
                triggerBrowserDownload(downloadUrl, item.name);
              }
              return {
                ...item,
                status: 'completed',
                bytesTransferred: item.size,
                speedBps: 0,
                etaSeconds: 0,
                downloadUrl: downloadUrl ?? item.downloadUrl
              };
            })
          );
          notifyCompletionFeedback();
        },
        onTransferCancelled: (transferId) => {
          setTransfers((prev) =>
            prev.map((item) =>
              item.id === transferId
                ? { ...item, status: 'cancelled', speedBps: 0, etaSeconds: null }
                : item
            )
          );
          if (incomingPromptRef.current) {
            const remaining = incomingPromptRef.current.files.filter((f) => f.id !== transferId);
            setIncomingPrompt(
              remaining.length > 0 ? { ...incomingPromptRef.current, files: remaining } : null
            );
          }
        },
        onTransferError: (transferId, message) => {
          setTransfers((prev) =>
            prev.map((item) =>
              item.id === transferId
                ? { ...item, status: 'error', speedBps: 0, etaSeconds: null, error: message }
                : item
            )
          );
        },
        onTextReceived: (msg) => {
          const detectedUrl = extractHttpUrl(msg.text);
          const byteLength = new TextEncoder().encode(msg.text).byteLength;
          setTransfers((prev) => [
            {
              id: msg.id,
              kind: 'text',
              name: detectedUrl ? detectedUrl : 'Text note',
              size: byteLength,
              mimeType: 'text/plain',
              direction: 'receive',
              status: 'completed',
              bytesTransferred: byteLength,
              speedBps: 0,
              etaSeconds: 0,
              textContent: msg.text,
              createdAt: msg.createdAt
            },
            ...prev
          ]);
          notifyCompletionFeedback();
        },
        onGameMessage: (msg) => {
          if (msg.type === 'game_invite') {
            setIncomingGameInvite(msg.game);
            notifyIncomingFeedback();
          } else if (msg.type === 'game_accept') {
            setIncomingGameInvite(null);
            setActiveGame(msg.game);
          } else if (msg.type === 'game_decline') {
            setIncomingGameInvite(null);
          } else if (msg.type === 'game_close') {
            setIncomingGameInvite(null);
            setActiveGame(null);
          } else {
            setLastGameMessage({ ...msg });
          }
        }
      });

      peerRef.current = peer;
      return peer;
    },
    [clearConnectTimer, destroyPeer, notifyCompletionFeedback, notifyIncomingFeedback]
  );

  const startHostingSession = useCallback(async (adapter: SignalingAdapter, pin: string) => {
    setConnectionError(null);
    setPeerDevice(null);
    setConnectionState('hosting');
    activeRoleRef.current = 'host';
    activePinRef.current = pin;

    try {
      await adapter.createRoom(pin, deviceRef.current);
      await adapter.announcePresence(deviceRef.current, pin).catch(() => undefined);
    } catch (err) {
      setConnectionState('error');
      setConnectionError(err instanceof Error ? err.message : 'Could not host room');
    }
  }, []);

  const createAdapter = useCallback((): SignalingAdapter => {
    return new FirestoreSignalingAdapter({
      onPeerJoined: (remote: DeviceIdentity) => {
        setPeerDevice(remote);
        setConnectionState('connecting');
        const peer = createPeerInstance('host', activePinRef.current);
        void peer
          .createOffer()
          .then((offer) => adapterRef.current?.sendOffer(activePinRef.current, offer))
          .catch((err) => {
            setConnectionState('error');
            setConnectionError(err instanceof Error ? err.message : 'Offer failed');
          });
      },
      onPeerLeft: () => {
        destroyPeer();
        setPeerDevice(null);
        if (activeRoleRef.current === 'host') {
          setConnectionState('hosting');
        } else {
          setConnectionState('idle');
        }
      },
      onOffer: (sdp: RTCSessionDescriptionInit) => {
        connectStageRef.current = 'ice_checking';
        if (!peerRef.current) {
          createPeerInstance('guest', activePinRef.current);
        }
        const peer = peerRef.current;
        if (!peer) return;
        void peer
          .acceptOfferAndCreateAnswer(sdp)
          .then((answer) => adapterRef.current?.sendAnswer(activePinRef.current, answer))
          .catch((err) => {
            setConnectionState('error');
            setConnectionError(err instanceof Error ? err.message : 'Answer failed');
          });
      },
      onAnswer: (sdp: RTCSessionDescriptionInit) => {
        void peerRef.current?.acceptAnswer(sdp).catch((err) => {
          setConnectionState('error');
          setConnectionError(err instanceof Error ? err.message : 'Failed to accept answer');
        });
      },
      onIceCandidate: (candidate: RTCIceCandidateInit) => {
        void peerRef.current?.addIceCandidate(candidate);
      },
      onError: (message: string) => {
        setConnectionError(message);
      }
    });
  }, [createPeerInstance, destroyPeer]);

  const connectWithPin = useCallback(
    async (rawPin: string) => {
      const pin = rawPin.trim();
      if (!isValidPin(pin)) {
        setConnectionError('Enter a valid 4-digit PIN');
        return;
      }
      if (pin === myPinRef.current) {
        setConnectionError('Cannot connect to your own PIN');
        return;
      }

      const adapter = adapterRef.current;
      if (!adapter) {
        return;
      }

      setConnectionError(null);
      setConnectionState('connecting');
      clearConnectTimer();

      try {
        connectStageRef.current = 'joining';
        await adapter.leaveRoom(activePinRef.current);
        createPeerInstance('guest', pin);
        connectTimerRef.current = setTimeout(() => {
          connectTimerRef.current = null;
          if (connectionStateRef.current === 'connecting') {
            const stage = connectStageRef.current;
            destroyPeer();
            setPeerDevice(null);
            setConnectionState('error');
            setConnectionError(
              stage === 'waiting_offer'
                ? 'Other device did not respond. Keep its screen awake or refresh it and try again.'
                : 'Connection timed out over this network. Keep both devices on the same Wi-Fi/hotspot and try again.'
            );
            if (adapterRef.current === adapter) {
              void adapter.createRoom(myPinRef.current, deviceRef.current).catch(() => undefined);
              void adapter.announcePresence(deviceRef.current, myPinRef.current).catch(() => undefined);
              activeRoleRef.current = 'host';
              activePinRef.current = myPinRef.current;
            }
          }
        }, CONNECT_TIMEOUT_MS);
        const hostDevice = await adapter.joinRoom(pin, deviceRef.current);
        connectStageRef.current = 'waiting_offer';
        if (hostDevice) {
          setPeerDevice(hostDevice);
        }
      } catch (err) {
        destroyPeer();
        setPeerDevice(null);
        setConnectionState('error');
        setConnectionError(err instanceof Error ? err.message : 'Unable to join room');
        if (adapterRef.current === adapter) {
          void adapter.createRoom(myPinRef.current, deviceRef.current).catch(() => undefined);
          void adapter.announcePresence(deviceRef.current, myPinRef.current).catch(() => undefined);
          activeRoleRef.current = 'host';
          activePinRef.current = myPinRef.current;
        }
      }
    },
    [clearConnectTimer, createPeerInstance, destroyPeer]
  );

  useEffect(() => {
    const adapter = createAdapter();
    adapterRef.current = adapter;
    setNearbyPeers([]);

    if (nearbyUnsubRef.current) {
      nearbyUnsubRef.current();
      nearbyUnsubRef.current = null;
    }
    nearbyUnsubRef.current = adapter.subscribeNearby(deviceRef.current.id, (peers) => {
      setNearbyPeers(peers);
    });

    const pendingPin = autoConnectPinRef.current;
    if (pendingPin && pendingPin !== myPinRef.current) {
      autoConnectPinRef.current = null;
      if (typeof window !== 'undefined' && window.location.search.includes('pin=')) {
        window.history.replaceState({}, '', '/');
      }
      void connectWithPin(pendingPin);
    } else {
      void startHostingSession(adapter, myPinRef.current);
    }

    const handlePageCleanup = () => {
      void adapter.removePresence(deviceRef.current.id);
      if (activeRoleRef.current === 'host') {
        void adapter.leaveRoom(activePinRef.current);
      }
    };

    const handleNetworkOrVisibilityRefresh = () => {
      if (document.visibilityState === 'hidden') {
        void adapter.removePresence(deviceRef.current.id);
        return;
      }
      const state = connectionStateRef.current;
      if (state === 'idle' || state === 'hosting' || state === 'error') {
        void adapter.announcePresence(deviceRef.current, myPinRef.current).catch(() => undefined);
      } else {
        void adapter.refreshNearby?.().catch(() => undefined);
      }
    };

    const heartbeatTimer = setInterval(() => {
      if (document.visibilityState === 'hidden') {
        return;
      }
      const state = connectionStateRef.current;
      if (state === 'idle' || state === 'hosting' || state === 'error') {
        void adapter.announcePresence(deviceRef.current, myPinRef.current).catch(() => undefined);
      }
    }, PRESENCE_HEARTBEAT_MS);

    const netInfo = (navigator as unknown as NavigatorWithConnection).connection;

    window.addEventListener('online', handleNetworkOrVisibilityRefresh);
    document.addEventListener('visibilitychange', handleNetworkOrVisibilityRefresh);
    netInfo?.addEventListener('change', handleNetworkOrVisibilityRefresh);
    window.addEventListener('pagehide', handlePageCleanup);
    window.addEventListener('beforeunload', handlePageCleanup);

    return () => {
      clearInterval(heartbeatTimer);
      window.removeEventListener('online', handleNetworkOrVisibilityRefresh);
      document.removeEventListener('visibilitychange', handleNetworkOrVisibilityRefresh);
      netInfo?.removeEventListener('change', handleNetworkOrVisibilityRefresh);
      window.removeEventListener('pagehide', handlePageCleanup);
      window.removeEventListener('beforeunload', handlePageCleanup);
      if (nearbyUnsubRef.current) {
        nearbyUnsubRef.current();
        nearbyUnsubRef.current = null;
      }
      destroyPeer();
      void adapter.removePresence(deviceRef.current.id);
      void adapter.leaveRoom(activePinRef.current);
      adapter.destroy();
      if (adapterRef.current === adapter) {
        adapterRef.current = null;
      }
    };
  }, [createAdapter, destroyPeer, startHostingSession, connectWithPin]);

  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      if (nfcCleanupRef.current) {
        nfcCleanupRef.current();
        nfcCleanupRef.current = null;
      }
      for (const url of urls) {
        URL.revokeObjectURL(url);
      }
      urls.clear();
    };
  }, []);

  const setDeviceName = useCallback((name: string) => {
    const updated = saveDeviceName(name);
    setDevice(updated);
    if (adapterRef.current && activeRoleRef.current === 'host') {
      void adapterRef.current.announcePresence(updated, myPinRef.current).catch(() => undefined);
    }
  }, []);

  const disconnect = useCallback(() => {
    const adapter = adapterRef.current;
    destroyPeer();
    setPeerDevice(null);
    setConnectionError(null);
    if (adapter) {
      void adapter.leaveRoom(activePinRef.current).then(() => {
        if (adapterRef.current === adapter) {
          void startHostingSession(adapter, myPinRef.current);
        }
      });
    } else {
      setConnectionState('idle');
    }
  }, [destroyPeer, startHostingSession]);

  const regeneratePin = useCallback(() => {
    const nextPin = generatePin();
    const adapter = adapterRef.current;
    destroyPeer();
    setPeerDevice(null);
    setConnectionError(null);
    setMyPin(nextPin);
    myPinRef.current = nextPin;
    if (adapter) {
      void adapter.leaveRoom(activePinRef.current).then(() => {
        if (adapterRef.current === adapter) {
          void startHostingSession(adapter, nextPin);
        }
      });
    }
  }, [destroyPeer, startHostingSession]);

  const sendFiles = useCallback(async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const peer = peerRef.current;
    if (!peer) {
      setConnectionError('Connect to a device before sending files');
      return;
    }

    const batchId = createId();
    const entries: OutgoingFileEntry[] = await Promise.all(
      files.map(async (file) => ({
        id: createId(),
        file,
        previewDataUrl: await createImageThumbnail(file)
      }))
    );

    const now = Date.now();
    const newTransfers: TransferItem[] = entries.map((entry) => ({
      id: entry.id,
      kind: 'file',
      name: entry.file.name,
      size: entry.file.size,
      mimeType: entry.file.type || 'application/octet-stream',
      direction: 'send',
      status: 'pending_accept',
      bytesTransferred: 0,
      speedBps: 0,
      etaSeconds: null,
      previewDataUrl: entry.previewDataUrl,
      createdAt: now
    }));

    pendingBatchesRef.current.set(
      batchId,
      entries.map((e) => e.id)
    );
    setTransfers((prev) => [...newTransfers, ...prev]);

    try {
      await peer.sendBatch(batchId, entries);
    } catch (err) {
      pendingBatchesRef.current.delete(batchId);
      const idSet = new Set(entries.map((e) => e.id));
      const msg = err instanceof Error ? err.message : 'Transfer failed';
      setTransfers((prev) =>
        prev.map((item) =>
          idSet.has(item.id) && item.status !== 'completed'
            ? { ...item, status: 'error', error: msg }
            : item
        )
      );
    }
  }, []);

  const sendText = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const peer = peerRef.current;
      if (!peer) {
        setConnectionError('Connect to a device before sending text');
        return;
      }

      const id = createId();
      const createdAt = Date.now();
      const byteLength = new TextEncoder().encode(trimmed).byteLength;
      const detectedUrl = extractHttpUrl(trimmed);

      try {
        peer.sendText(id, trimmed, createdAt);
        setTransfers((prev) => [
          {
            id,
            kind: 'text',
            name: detectedUrl ? detectedUrl : 'Text note',
            size: byteLength,
            mimeType: 'text/plain',
            direction: 'send',
            status: 'completed',
            bytesTransferred: byteLength,
            speedBps: 0,
            etaSeconds: 0,
            textContent: trimmed,
            createdAt
          },
          ...prev
        ]);
        notifyCompletionFeedback();
      } catch (err) {
        setConnectionError(err instanceof Error ? err.message : 'Failed to send text');
      }
    },
    [notifyCompletionFeedback]
  );

  const acceptIncoming = useCallback(() => {
    const prompt = incomingPromptRef.current;
    const peer = peerRef.current;
    if (!prompt || !peer) return;

    const idSet = new Set(prompt.files.map((f) => f.id));
    setTransfers((prev) =>
      prev.map((item) =>
        idSet.has(item.id) && item.status === 'pending_accept'
          ? { ...item, status: 'transferring' }
          : item
      )
    );
    setIncomingPrompt(null);
    try {
      peer.respondToBatch(prompt.batchId, true, prompt.files);
    } catch {
      void 0;
    }
  }, []);

  const declineIncoming = useCallback(() => {
    const prompt = incomingPromptRef.current;
    const peer = peerRef.current;
    if (!prompt) return;

    const idSet = new Set(prompt.files.map((f) => f.id));
    setTransfers((prev) =>
      prev.map((item) =>
        idSet.has(item.id) && item.status === 'pending_accept'
          ? { ...item, status: 'declined' }
          : item
      )
    );
    setIncomingPrompt(null);
    if (peer) {
      try {
        peer.respondToBatch(prompt.batchId, false);
      } catch {
        void 0;
      }
    }
  }, []);

  const cancelTransfer = useCallback((transferId: string) => {
    peerRef.current?.cancelTransfer(transferId);
    setTransfers((prev) =>
      prev.map((item) =>
        item.id === transferId
          ? { ...item, status: 'cancelled', speedBps: 0, etaSeconds: null }
          : item
      )
    );
  }, []);

  const clearCompleted = useCallback(() => {
    setTransfers((prev) => {
      const kept: TransferItem[] = [];
      for (const item of prev) {
        const isTerminal =
          item.status === 'completed' ||
          item.status === 'declined' ||
          item.status === 'cancelled' ||
          item.status === 'error';
        if (isTerminal) {
          if (item.downloadUrl) {
            URL.revokeObjectURL(item.downloadUrl);
            objectUrlsRef.current.delete(item.downloadUrl);
          }
        } else {
          kept.push(item);
        }
      }
      return kept;
    });
  }, []);

  const startNfcShare = useCallback(async () => {
    if (!nfcSupported) {
      setNfcStatus('NFC is not supported on this browser');
      return;
    }
    setNfcStatus('Hold near another NFC device or tag to share PIN...');
    try {
      await writePinNdef(roomUrl);
      setNfcStatus('PIN shared via NFC');
    } catch (err) {
      setNfcStatus(err instanceof Error ? err.message : 'NFC write failed');
    }
  }, [nfcSupported, roomUrl]);

  const startNfcScan = useCallback(async () => {
    if (!nfcSupported) {
      setNfcStatus('NFC is not supported on this browser');
      return;
    }
    if (nfcCleanupRef.current) {
      nfcCleanupRef.current();
      nfcCleanupRef.current = null;
    }
    setNfcStatus('Tap an NFC tag or device to pair...');
    try {
      const stop = await scanPinNdef(
        (pin) => {
          setNfcStatus(`Paired PIN ${pin}`);
          stop();
          nfcCleanupRef.current = null;
          void connectWithPin(pin);
        },
        (err) => {
          setNfcStatus(err.message);
        }
      );
      nfcCleanupRef.current = stop;
    } catch (err) {
      setNfcStatus(err instanceof Error ? err.message : 'NFC scan failed');
    }
  }, [nfcSupported, connectWithPin]);

  const sendGameMessage = useCallback((msg: GameMessage) => {
    peerRef.current?.sendGameMessage(msg);
  }, []);

  const inviteGame = useCallback((game: GameId) => {
    setIncomingGameInvite(null);
    setActiveGame(game);
    setLastGameMessage(null);
    peerRef.current?.sendGameMessage({ type: 'game_invite', game });
  }, []);

  const acceptGameInvite = useCallback(() => {
    setIncomingGameInvite((current) => {
      if (current) {
        setActiveGame(current);
        setLastGameMessage(null);
        peerRef.current?.sendGameMessage({ type: 'game_accept', game: current });
      }
      return null;
    });
  }, []);

  const declineGameInvite = useCallback(() => {
    setIncomingGameInvite((current) => {
      if (current) {
        peerRef.current?.sendGameMessage({ type: 'game_decline', game: current });
      }
      return null;
    });
  }, []);

  const closeGame = useCallback(() => {
    setActiveGame(null);
    setIncomingGameInvite(null);
    setLastGameMessage(null);
    peerRef.current?.sendGameMessage({ type: 'game_close' });
  }, []);

  return {
    device,
    setDeviceName,
    myPin,
    roomUrl,
    connectionState,
    connectionRoute,
    connectionError,
    peerDevice,
    nearbyPeers,
    transfers,
    incomingPrompt,
    nfcSupported,
    nfcStatus,
    isHost,
    incomingGameInvite,
    activeGame,
    lastGameMessage,
    connectWithPin,
    disconnect,
    regeneratePin,
    sendFiles,
    sendText,
    acceptIncoming,
    declineIncoming,
    cancelTransfer,
    clearCompleted,
    startNfcShare,
    startNfcScan,
    inviteGame,
    acceptGameInvite,
    declineGameInvite,
    closeGame,
    sendGameMessage
  };
}
