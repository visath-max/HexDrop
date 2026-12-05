export type DeviceKind = 'watch' | 'iphone' | 'phone' | 'tablet' | 'laptop' | 'tv';

export interface DeviceIdentity {
  id: string;
  name: string;
  kind: DeviceKind;
}

export type TransferStatus =
  | 'queued'
  | 'pending_accept'
  | 'transferring'
  | 'completed'
  | 'declined'
  | 'cancelled'
  | 'error';

export type TransferDirection = 'send' | 'receive';

export interface TransferItem {
  id: string;
  kind: 'file' | 'text';
  name: string;
  size: number;
  mimeType: string;
  direction: TransferDirection;
  status: TransferStatus;
  bytesTransferred: number;
  speedBps: number;
  etaSeconds: number | null;
  textContent?: string;
  previewDataUrl?: string;
  downloadUrl?: string;
  error?: string;
  createdAt: number;
}

export interface IncomingFileMeta {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  previewDataUrl?: string;
}

export interface IncomingPrompt {
  batchId: string;
  senderName: string;
  senderKind: DeviceKind;
  files: IncomingFileMeta[];
}

export interface NearbyPeer {
  id: string;
  pin: string;
  name: string;
  kind: DeviceKind;
  updatedAt: number;
}

export type ConnectionState = 'idle' | 'hosting' | 'connecting' | 'connected' | 'error';

export type FestivalKind = 'christmas' | 'pongal' | 'diwali' | 'ramadan';

export type ActiveAmbience = 'winter' | FestivalKind;

export type AmbienceMode = 'auto' | ActiveAmbience | 'off';

export type ControlMessage =
  | {
      type: 'batch_offer';
      batchId: string;
      senderName: string;
      senderKind: DeviceKind;
      files: IncomingFileMeta[];
    }
  | {
      type: 'batch_accept';
      batchId: string;
    }
  | {
      type: 'batch_decline';
      batchId: string;
    }
  | {
      type: 'file_start';
      fileId: string;
    }
  | {
      type: 'file_done';
      fileId: string;
    }
  | {
      type: 'text_drop';
      id: string;
      text: string;
      createdAt: number;
    }
  | {
      type: 'cancel_transfer';
      transferId: string;
    }
  | {
      type: 'device_hello';
      device: DeviceIdentity;
    };

export type SignalingPayload =
  | {
      type: 'offer';
      sdp: RTCSessionDescriptionInit;
      sessionId?: string;
    }
  | {
      type: 'answer';
      sdp: RTCSessionDescriptionInit;
      sessionId?: string;
    }
  | {
      type: 'ice';
      candidate: RTCIceCandidateInit;
      sessionId?: string;
    }
  | {
      type: 'presence';
      peer: NearbyPeer;
      sessionId?: string;
    };

export type ConnectionRoute = 'direct' | 'relay' | null;

export type GameId = 'tictactoe' | 'basketball' | 'airhockey';

export type GameMessage =
  | { type: 'game_invite'; game: GameId }
  | { type: 'game_accept'; game: GameId }
  | { type: 'game_decline'; game: GameId }
  | { type: 'game_close' }
  | { type: 'game_restart'; game: GameId }
  | { type: 'ttt_move'; cell: number }
  | { type: 'bball_score'; score: number; streak: number; swish: boolean }
  | { type: 'hockey_paddle'; x: number; y: number }
  | {
      type: 'hockey_state';
      px: number;
      py: number;
      pvx: number;
      pvy: number;
      hx: number;
      hy: number;
      sh: number;
      sg: number;
      goalBy?: 'host' | 'guest';
    };

export interface UseHexDropResult {
  device: DeviceIdentity;
  setDeviceName: (name: string) => void;
  myPin: string;
  roomUrl: string;
  connectionState: ConnectionState;
  connectionRoute: ConnectionRoute;
  connectionError: string | null;
  peerDevice: DeviceIdentity | null;
  nearbyPeers: NearbyPeer[];
  transfers: TransferItem[];
  incomingPrompt: IncomingPrompt | null;
  nfcSupported: boolean;
  nfcStatus: string | null;
  isHost: boolean;
  incomingGameInvite: GameId | null;
  activeGame: GameId | null;
  lastGameMessage: GameMessage | null;
  connectWithPin: (pin: string) => Promise<void>;
  disconnect: () => void;
  regeneratePin: () => void;
  sendFiles: (files: FileList | File[]) => Promise<void>;
  sendText: (text: string) => Promise<void>;
  acceptIncoming: () => void;
  declineIncoming: () => void;
  cancelTransfer: (transferId: string) => void;
  clearCompleted: () => void;
  startNfcShare: () => Promise<void>;
  startNfcScan: () => Promise<void>;
  inviteGame: (game: GameId) => void;
  acceptGameInvite: () => void;
  declineGameInvite: () => void;
  closeGame: () => void;
  sendGameMessage: (msg: GameMessage) => void;
}
