import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Check,
  Copy,
  Nfc,
  QrCode,
  Radio,
  RefreshCw
} from 'lucide-react';
import type {
  ActiveAmbience,
  ConnectionState,
  DeviceIdentity,
  NearbyPeer
} from '../types/hexdrop';
import { isValidPin } from '../utils/formatters';
import { CardSnowCap } from './CardSnowCap';
import { DeviceControls } from './DeviceControls';
import { DeviceIcon } from './DeviceIcon';
import { DottedGlowBackground } from './DottedGlowBackground';
import type { ToastVariant } from './ToastPopup';
import { WifiSearchingLoader } from './WifiSearchingLoader';

interface PairPanelProps {
  device: DeviceIdentity;
  onRenameDevice: (name: string) => void;
  myPin: string;
  roomUrl: string;
  connectionState: ConnectionState;
  peerDevice: DeviceIdentity | null;
  nearbyPeers: NearbyPeer[];
  nfcSupported: boolean;
  ambience?: ActiveAmbience | null;
  snowActive?: boolean;
  canInstall?: boolean;
  onInstall?: () => void;
  onConnectWithPin: (pin: string) => Promise<void>;
  onRegeneratePin: () => void;
  onOpenScanner: () => void;
  onStartNfcShare: () => Promise<void>;
  onStartNfcScan: () => Promise<void>;
  onDisconnect: () => void;
  onNotify: (message: string, variant?: ToastVariant) => void;
}

const QR_FG_COLORS: Record<ActiveAmbience, string> = {
  winter: '#1F2729',
  christmas: '#3B1E1A',
  pongal: '#2E2418',
  diwali: '#362015',
  ramadan: '#1B3430'
};

export function PairPanel({
  device,
  onRenameDevice,
  myPin,
  roomUrl,
  connectionState,
  peerDevice,
  nearbyPeers,
  nfcSupported,
  ambience = null,
  snowActive = false,
  canInstall = false,
  onInstall,
  onConnectWithPin,
  onRegeneratePin,
  onOpenScanner,
  onStartNfcShare,
  onStartNfcScan,
  onDisconnect,
  onNotify
}: PairPanelProps) {
  const [pinInput, setPinInput] = useState('');
  const [copiedPin, setCopiedPin] = useState(false);

  const isConnecting = connectionState === 'connecting';
  const canConnect = isValidPin(pinInput) && !isConnecting;
  const qrFgColor = ambience ? QR_FG_COLORS[ambience] : '#1F2729';

  const handleCopyPin = async () => {
    if (!myPin) {
      return;
    }
    try {
      await navigator.clipboard.writeText(myPin);
      setCopiedPin(true);
      onNotify(`PIN ${myPin} copied to clipboard`, 'success');
      window.setTimeout(() => setCopiedPin(false), 1800);
    } catch {
      setCopiedPin(false);
      onNotify('Unable to copy PIN to clipboard', 'error');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canConnect) {
      return;
    }
    await onConnectWithPin(pinInput.trim());
  };

  if (connectionState === 'connected') {
    return (
      <div className="glass-surface rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-2.5 h-2.5 rounded-full bg-[var(--sage)] shrink-0" />
          <DeviceIcon kind={peerDevice?.kind ?? 'laptop'} className="w-4 h-4 text-[var(--accent)] shrink-0" />
          <span className="text-sm font-medium text-[var(--text-primary)] truncate">
            {peerDevice?.name ?? 'Connected Device'}
          </span>
        </div>
        <button
          type="button"
          onClick={onDisconnect}
          className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface-solid)] px-3 py-1 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--sage)] transition-colors shrink-0"
        >
          Disconnect
        </button>
      </div>
    );
  }

  return (
    <section className="w-full flex flex-col gap-3 min-[320px]:gap-4 sm:gap-5 md:gap-6 lg:gap-7 2xl:gap-8">
      <div className="flex md:hidden justify-center">
        <DeviceControls
          device={device}
          onRenameDevice={onRenameDevice}
          canInstall={canInstall}
          onInstall={onInstall ?? (() => undefined)}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 min-[320px]:gap-4 sm:gap-5 md:gap-6 lg:gap-7 2xl:gap-8 items-stretch">
        <div className="glass-surface relative rounded-2xl min-[320px]:rounded-3xl p-3 min-[320px]:p-5 sm:p-6 md:p-7 lg:p-9 2xl:p-11 flex flex-col items-center justify-between gap-3 min-[320px]:gap-4 lg:gap-6 text-center">
          <DottedGlowBackground />
          <CardSnowCap active={snowActive} seed={0.8} />
          <div className="relative z-10 w-full flex flex-col items-center justify-between flex-1 gap-3 min-[320px]:gap-4 lg:gap-6">
          <div className="space-y-0.5 lg:space-y-1">
            <h1 className="text-sm min-[320px]:text-base sm:text-lg md:text-xl lg:text-2xl 2xl:text-3xl font-semibold text-[var(--text-primary)]">
              Receive
            </h1>
            <p className="hidden min-[320px]:block text-xs sm:text-sm lg:text-base text-[var(--text-secondary)]">
              Share your PIN or QR code
            </p>
          </div>

          <div className="flex flex-col items-center gap-2.5 min-[320px]:gap-3 lg:gap-5">
            <button
              type="button"
              onClick={handleCopyPin}
              aria-label={`Copy PIN ${myPin}`}
              title="Tap to copy PIN"
              className="group inline-flex items-center gap-2.5 rounded-2xl px-3 py-1.5 hover:bg-[var(--accent-soft)] transition-colors"
            >
              <span className="tabular-nums text-3xl min-[320px]:text-4xl sm:text-5xl md:text-5xl lg:text-6xl 2xl:text-7xl font-semibold tracking-[0.16em] text-[var(--text-primary)]">
                {myPin || '----'}
              </span>
              {copiedPin ? (
                <Check className="hex-pop-in w-4 h-4 sm:w-5 sm:h-5 lg:w-6 lg:h-6 text-[var(--sage)] shrink-0" strokeWidth={2.5} aria-hidden="true" />
              ) : (
                <Copy className="w-4 h-4 sm:w-5 sm:h-5 lg:w-6 lg:h-6 text-[var(--text-secondary)] group-hover:text-[var(--accent)] shrink-0 transition-colors" aria-hidden="true" />
              )}
            </button>

            <div className="bg-white p-2.5 min-[320px]:p-3.5 md:p-4 rounded-2xl min-[320px]:rounded-3xl border border-[var(--festive-ring)] shadow-[0_8px_28px_-10px_var(--festive-ring)]">
              <QRCodeSVG
                value={roomUrl || 'hexdrop'}
                size={256}
                level="H"
                bgColor="#FFFFFF"
                fgColor={qrFgColor}
                imageSettings={{
                  src: '/favicon.png',
                  height: 48,
                  width: 48,
                  excavate: true
                }}
                className="w-24 h-24 min-[320px]:w-36 min-[320px]:h-36 sm:w-44 sm:h-44 md:w-48 md:h-48 lg:w-56 lg:h-56 2xl:w-64 2xl:h-64 block"
              />
            </div>
          </div>

          <div className="flex items-center justify-center gap-2 lg:gap-3 flex-wrap">
            <button
              type="button"
              onClick={onRegeneratePin}
              className="hex-btn-secondary group inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface-solid)] hover:border-[var(--sage)] px-3 py-1.5 md:px-4 md:py-2 lg:px-5 lg:py-2.5 2xl:px-6 2xl:py-3 text-xs sm:text-sm lg:text-base font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <RefreshCw className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-[var(--sage)] transition-transform duration-500 group-hover:rotate-180" aria-hidden="true" />
              <span>New PIN</span>
            </button>

            {nfcSupported && (
              <button
                type="button"
                onClick={onStartNfcShare}
                className="hex-btn-secondary inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface-solid)] px-3 py-1.5 md:px-4 md:py-2 lg:px-5 lg:py-2.5 2xl:px-6 2xl:py-3 text-xs sm:text-sm lg:text-base font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
              >
                <Nfc className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-[var(--accent)]" aria-hidden="true" />
                <span>NFC Share</span>
              </button>
            )}
          </div>
          </div>
        </div>

        <div className="glass-surface relative rounded-2xl min-[320px]:rounded-3xl p-3 min-[320px]:p-5 sm:p-6 md:p-7 lg:p-9 2xl:p-11 flex flex-col justify-between gap-4 lg:gap-6">
          <DottedGlowBackground />
          <CardSnowCap active={snowActive} seed={2.4} className="hidden md:block" />
          <div className="relative z-10 w-full flex flex-col justify-between flex-1 gap-4 lg:gap-6">
          <div className="space-y-3 lg:space-y-5">
            <div className="space-y-0.5 lg:space-y-1 text-center md:text-left">
              <h2 className="text-sm min-[320px]:text-base sm:text-lg md:text-xl lg:text-2xl 2xl:text-3xl font-semibold text-[var(--text-primary)]">
                Connect
              </h2>
              <p className="hidden min-[320px]:block text-xs sm:text-sm lg:text-base text-[var(--text-secondary)]">
                Enter the other device&apos;s 4-digit PIN
              </p>
            </div>

            <form
              onSubmit={handleSubmit}
              className="relative flex items-center gap-1.5 rounded-2xl bg-[var(--bg-surface-solid)] border border-[var(--border-hairline)] focus-within:border-[var(--accent)] p-1.5 transition-colors"
            >
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={4}
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="0000"
                aria-label="Enter 4-digit PIN"
                className="tabular-nums text-center tracking-[0.25em] text-xl min-[320px]:text-2xl lg:text-3xl 2xl:text-4xl font-semibold bg-transparent text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/45 px-2 py-1.5 sm:py-2 flex-1 min-w-0 outline-none"
              />
              <button
                type="submit"
                disabled={!canConnect}
                data-loading={isConnecting ? 'true' : 'false'}
                aria-label={isConnecting ? 'Connecting' : 'Connect'}
                className="hex-connect-btn hex-btn-primary inline-flex items-center justify-center rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-45 disabled:pointer-events-none text-white font-semibold px-4 sm:px-5 lg:px-6 h-11 lg:h-12 text-sm lg:text-base shrink-0"
              >
                {isConnecting ? (
                  <span className="hex-connect-spinner" aria-hidden="true" />
                ) : (
                  <span>Connect</span>
                )}
              </button>
            </form>

            <div className="flex items-center gap-2 lg:gap-3 flex-wrap">
              <button
                type="button"
                onClick={onOpenScanner}
                className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface-solid)] hover:border-[var(--accent)] px-4 py-2.5 lg:px-5 lg:py-3 text-xs sm:text-sm lg:text-base font-medium text-[var(--text-primary)] transition-colors"
              >
                <QrCode className="w-4 h-4 lg:w-5 lg:h-5 text-[var(--accent)] shrink-0" aria-hidden="true" />
                <span>Scan QR</span>
              </button>

              {nfcSupported && (
                <button
                  type="button"
                  onClick={onStartNfcScan}
                  className="hex-btn-secondary flex-1 min-w-[110px] inline-flex items-center justify-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface-solid)] hover:border-[var(--sage)] px-3 py-2.5 lg:px-5 lg:py-3 text-xs sm:text-sm lg:text-base font-medium text-[var(--text-primary)]"
                >
                  <Nfc className="w-4 h-4 lg:w-5 lg:h-5 text-[var(--accent)] shrink-0" aria-hidden="true" />
                  <span>NFC Tap</span>
                </button>
              )}
            </div>
          </div>

          <div className="border-t border-[var(--border-hairline)] pt-3 sm:pt-4 lg:pt-5 space-y-2.5 lg:space-y-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm lg:text-base font-medium text-[var(--text-secondary)]">
                <Radio className="w-3.5 h-3.5 sm:w-4 sm:h-4 lg:w-5 lg:h-5 text-[var(--sage)]" aria-hidden="true" />
                <span>Nearby Devices</span>
              </span>
              {nearbyPeers.length > 0 && (
                <span className="tabular-nums text-xs lg:text-sm text-[var(--sage)] font-medium">
                  {nearbyPeers.length}
                </span>
              )}
            </div>

            {nearbyPeers.length === 0 ? (
              <div className="flex items-center gap-3 py-1">
                <WifiSearchingLoader />
                <p className="text-xs sm:text-sm lg:text-base text-[var(--text-secondary)]">
                  Listening on your network… On a different network? Use the 4-digit PIN or QR code.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 min-[320px]:grid-cols-2 gap-2 lg:gap-3">
                {nearbyPeers.map((peer) => (
                  <button
                    key={peer.id}
                    type="button"
                    disabled={isConnecting}
                    onClick={() => {
                      if (typeof window !== 'undefined') {
                        window.location.assign(`/?pin=${encodeURIComponent(peer.pin)}`);
                      } else {
                        void onConnectWithPin(peer.pin);
                      }
                    }}
                    className="hex-btn-secondary flex items-center gap-2.5 lg:gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface-solid)] hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] px-3 py-2.5 lg:p-3.5 2xl:px-4 2xl:py-4 text-left focus-visible:outline-[3px] focus-visible:outline-[var(--accent)] disabled:opacity-50"
                  >
                    <DeviceIcon kind={peer.kind} filled className="w-6 h-6 text-[var(--accent)] shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs sm:text-sm lg:text-base 2xl:text-lg font-medium text-[var(--text-primary)] truncate">
                        {peer.name}
                      </span>
                      <span className="block text-[11px] sm:text-xs lg:text-sm text-[var(--text-secondary)] tabular-nums">
                        PIN {peer.pin}
                      </span>
                    </span>
                    <span className="hex-beacon w-2.5 h-2.5 rounded-full bg-[var(--sage)] shrink-0 ml-auto" />
                  </button>
                ))}
              </div>
            )}
          </div>
          </div>
        </div>
      </div>
    </section>
  );
}
