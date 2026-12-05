import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ClipboardPaste,
  Copy,
  Download,
  ExternalLink,
  File as FileIcon,
  FileText,
  Gamepad2,
  Image as ImageIcon,
  Link2,
  Send,
  UploadCloud,
  X
} from 'lucide-react';
import type { ConnectionRoute, DeviceIdentity, GameId, TransferItem } from '../types/hexdrop';
import {
  extractHttpUrl,
  formatBytes,
  formatEta,
  formatSpeed
} from '../utils/formatters';
import { CardSnowCap } from './CardSnowCap';
import { DeviceIcon } from './DeviceIcon';
import { DottedGlowBackground } from './DottedGlowBackground';

interface DropStageProps {
  peerDevice: DeviceIdentity | null;
  connectionRoute?: ConnectionRoute;
  transfers: TransferItem[];
  snowActive?: boolean;
  incomingGameInvite?: GameId | null;
  onOpenArcade: () => void;
  onAcceptGameInvite: () => void;
  onDeclineGameInvite: () => void;
  onDisconnect: () => void;
  onSendFiles: (files: FileList | File[]) => Promise<void>;
  onSendText: (text: string) => Promise<void>;
  onCancelTransfer: (transferId: string) => void;
  onClearCompleted: () => void;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName.toLowerCase();
  return tag === 'input' || tag === 'textarea' || target.isContentEditable;
}

function TransferThumbnail({ item }: { item: TransferItem }) {
  if (item.previewDataUrl) {
    return (
      <img
        src={item.previewDataUrl}
        alt={item.name}
        className="w-10 h-10 lg:w-12 lg:h-12 2xl:w-14 2xl:h-14 rounded-xl object-cover border border-[var(--border-hairline)] shrink-0"
      />
    );
  }
  const url = item.kind === 'text' && item.textContent ? extractHttpUrl(item.textContent) : null;
  let Icon = FileIcon;
  if (item.kind === 'text') {
    Icon = url ? Link2 : FileText;
  } else if (item.mimeType.startsWith('image/')) {
    Icon = ImageIcon;
  }
  return (
    <Icon className="w-6 h-6 lg:w-7 lg:h-7 text-[var(--accent)] shrink-0" aria-hidden="true" />
  );
}

export function DropStage({
  peerDevice,
  connectionRoute = null,
  transfers,
  snowActive = false,
  incomingGameInvite = null,
  onOpenArcade,
  onAcceptGameInvite,
  onDeclineGameInvite,
  onDisconnect,
  onSendFiles,
  onSendText,
  onCancelTransfer,
  onClearCompleted
}: DropStageProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragDepthRef = useRef(0);
  const [isDragging, setIsDragging] = useState(false);
  const [textDraft, setTextDraft] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    const handleWindowPaste = (e: ClipboardEvent) => {
      const clipboard = e.clipboardData;
      if (!clipboard) {
        return;
      }
      if (clipboard.files && clipboard.files.length > 0) {
        e.preventDefault();
        void onSendFiles(Array.from(clipboard.files));
        return;
      }
      if (isEditableTarget(e.target)) {
        return;
      }
      const pastedText = clipboard.getData('text/plain').trim();
      if (pastedText) {
        e.preventDefault();
        void onSendText(pastedText);
      }
    };

    window.addEventListener('paste', handleWindowPaste);
    return () => window.removeEventListener('paste', handleWindowPaste);
  }, [onSendFiles, onSendText]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      void onSendFiles(e.target.files);
      e.target.value = '';
    }
  };

  const handleSendTextSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = textDraft.trim();
    if (!trimmed) {
      return;
    }
    setTextDraft('');
    await onSendText(trimmed);
  };

  const handlePasteAndSend = async () => {
    if (!navigator.clipboard || typeof navigator.clipboard.readText !== 'function') {
      return;
    }
    try {
      const clipText = (await navigator.clipboard.readText()).trim();
      if (clipText) {
        await onSendText(clipText);
      }
    } catch {
      return;
    }
  };

  const handleCopyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((current) => (current === id ? null : current));
      }, 1800);
    } catch {
      setCopiedId(null);
    }
  };

  const hasFinishedItems = transfers.some(
    (t) =>
      t.status === 'completed' ||
      t.status === 'cancelled' ||
      t.status === 'declined' ||
      t.status === 'error'
  );

  return (
    <section className="w-full flex flex-col gap-3 min-[320px]:gap-4 sm:gap-5 md:gap-6 lg:gap-7">
      <div className="glass-surface rounded-2xl px-3 min-[320px]:px-4 sm:px-5 md:px-6 py-2.5 sm:py-3 md:py-3.5 lg:py-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="hex-beacon w-2.5 h-2.5 rounded-full bg-[var(--sage)] shrink-0" />
          <DeviceIcon
            kind={peerDevice?.kind ?? 'laptop'}
            className="w-4 h-4 sm:w-5 sm:h-5 lg:w-5 lg:h-5 text-[var(--accent)] shrink-0"
          />
          <span className="text-xs min-[320px]:text-sm sm:text-base lg:text-lg 2xl:text-xl font-semibold text-[var(--text-primary)] truncate">
            {peerDevice?.name ?? 'Connected Device'}
          </span>
          {connectionRoute && (
            <span
              className={`hidden min-[380px]:inline-flex items-center rounded-full px-2 py-0.5 text-[10px] sm:text-xs font-medium shrink-0 border ${
                connectionRoute === 'direct'
                  ? 'bg-[var(--sage-soft)] text-[var(--sage)] border-[var(--sage)]/30'
                  : 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent)]/30'
              }`}
            >
              {connectionRoute === 'direct' ? 'Direct Wi-Fi' : 'Cloud Relay'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenArcade}
            className="hex-btn-primary inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white px-3 py-1 sm:px-4 sm:py-1.5 lg:px-5 lg:py-2 text-xs sm:text-sm lg:text-base font-medium shrink-0"
          >
            <Gamepad2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
            <span>Play</span>
          </button>
          <button
            type="button"
            onClick={onDisconnect}
            className="hex-btn-secondary rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface-solid)] hover:border-[var(--sage)] px-3 py-1 sm:px-4 sm:py-1.5 lg:px-5 lg:py-2 text-xs sm:text-sm lg:text-base font-medium text-[var(--text-primary)] shrink-0"
          >
            Disconnect
          </button>
        </div>
      </div>

      {incomingGameInvite && (
        <div className="glass-surface rounded-2xl px-3.5 sm:px-5 py-2.5 sm:py-3 border border-[var(--accent)]/40 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Gamepad2 className="w-5 h-5 text-[var(--accent)] shrink-0" aria-hidden="true" />
            <p className="text-xs sm:text-sm font-medium text-[var(--text-primary)] truncate">
              {peerDevice?.name ?? 'Peer'} invited you to play{' '}
              <span className="text-[var(--accent)] font-semibold">
                {incomingGameInvite === 'airhockey'
                  ? '3D Ice Air Hockey'
                  : incomingGameInvite === 'basketball'
                    ? 'Basketball Shootout'
                    : 'Infinity Tic-Tac-Toe'}
              </span>
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onDeclineGameInvite}
              className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface-solid)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Later
            </button>
            <button
              type="button"
              onClick={onAcceptGameInvite}
              className="hex-btn-primary rounded-full bg-[var(--accent)] text-white px-3.5 py-1 text-xs font-semibold"
            >
              Join
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 min-[320px]:gap-4 sm:gap-5 md:gap-6 lg:gap-7">
        <div
          role="button"
          tabIndex={0}
          aria-label="Drop files here or choose files to send"
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          onDragEnter={(e) => {
            e.preventDefault();
            dragDepthRef.current += 1;
            setIsDragging(true);
          }}
          onDragOver={(e) => {
            e.preventDefault();
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
            if (dragDepthRef.current === 0) {
              setIsDragging(false);
            }
          }}
          onDrop={(e) => {
            e.preventDefault();
            dragDepthRef.current = 0;
            setIsDragging(false);
            if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
              void onSendFiles(e.dataTransfer.files);
            }
          }}
          className={`glass-surface relative rounded-2xl min-[320px]:rounded-3xl p-4 min-[320px]:p-6 md:p-8 lg:p-10 2xl:p-12 flex flex-col items-center justify-center text-center gap-3 lg:gap-4 cursor-pointer transition-colors border-2 border-dashed ${
            isDragging
              ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
              : 'border-[var(--sage)]/45 hover:border-[var(--accent)]'
          }`}
        >
          <DottedGlowBackground />
          <CardSnowCap active={snowActive} seed={0.6} />
          <input
            ref={fileInputRef}
            type="file"
            multiple
            onChange={handleFileChange}
            className="sr-only"
          />
          <UploadCloud
            className="relative z-10 hex-float w-9 h-9 sm:w-10 sm:h-10 lg:w-12 lg:h-12 text-[var(--accent)]"
            strokeWidth={1.8}
            aria-hidden="true"
          />
          <div className="relative z-10 space-y-1">
            <p className="text-sm sm:text-base lg:text-lg 2xl:text-xl font-semibold text-[var(--text-primary)]">
              Drop files to send
            </p>
            <p className="text-xs sm:text-sm lg:text-base text-[var(--text-secondary)]">
              Click to browse or press Ctrl+V to paste
            </p>
          </div>
          <span className="relative z-10 hex-btn-primary inline-flex items-center rounded-full bg-[var(--accent)] text-white px-4 py-1.5 lg:px-5 lg:py-2 text-xs sm:text-sm lg:text-base font-medium">
            Choose Files
          </span>
        </div>

        <form
          onSubmit={handleSendTextSubmit}
          className="glass-surface relative rounded-2xl min-[320px]:rounded-3xl p-3.5 min-[320px]:p-5 sm:p-6 md:p-7 lg:p-9 flex flex-col justify-between gap-3 lg:gap-4"
        >
          <DottedGlowBackground />
          <CardSnowCap active={snowActive} seed={2.1} className="hidden md:block" />
          <div className="relative z-10 space-y-2 flex-1 flex flex-col">
            <label
              htmlFor="hexdrop-text-composer"
              className="text-xs sm:text-sm lg:text-base font-semibold text-[var(--text-primary)]"
            >
              Instant Text &amp; Links
            </label>
            <textarea
              id="hexdrop-text-composer"
              value={textDraft}
              onChange={(e) => setTextDraft(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                  e.preventDefault();
                  void handleSendTextSubmit(e);
                }
              }}
              rows={3}
              placeholder="Write or paste a note or link…"
              className="w-full flex-1 lg:min-h-[140px] resize-none rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface-solid)] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/55 p-3 lg:p-4 text-xs sm:text-sm lg:text-base outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div className="relative z-10 flex items-center justify-end gap-2 lg:gap-3 flex-wrap">
            <button
              type="button"
              onClick={handlePasteAndSend}
              className="hex-btn-secondary inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface-solid)] hover:border-[var(--sage)] px-3 py-1.5 sm:px-4 sm:py-2 lg:px-5 lg:py-2.5 text-xs sm:text-sm lg:text-base font-medium text-[var(--text-primary)]"
            >
              <ClipboardPaste className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[var(--sage)]" aria-hidden="true" />
              <span>Paste &amp; Send</span>
            </button>
            <button
              type="submit"
              disabled={!textDraft.trim()}
              className="hex-btn-primary group inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-45 disabled:pointer-events-none text-white px-4 py-1.5 sm:px-5 sm:py-2 lg:px-6 lg:py-2.5 text-xs sm:text-sm lg:text-base font-semibold"
            >
              <Send className="w-3.5 h-3.5 sm:w-4 sm:h-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
              <span>Send</span>
            </button>
          </div>
        </form>
      </div>

      {transfers.length > 0 && (
        <div className="glass-surface relative rounded-2xl min-[320px]:rounded-3xl p-3.5 min-[320px]:p-5 sm:p-6 md:p-7 lg:p-8 space-y-3 lg:space-y-4">
          <DottedGlowBackground />
          <CardSnowCap active={snowActive} seed={3.3} className="hidden md:block" />
          <div className="relative z-10 flex items-center justify-between">
            <h2 className="text-xs sm:text-sm lg:text-base font-semibold text-[var(--text-primary)]">
              Transfers
            </h2>
            {hasFinishedItems && (
              <button
                type="button"
                onClick={onClearCompleted}
                className="text-xs sm:text-sm lg:text-base font-medium text-[var(--accent)] hover:underline"
              >
                Clear
              </button>
            )}
          </div>

          <ul className="relative z-10 space-y-2.5 lg:space-y-3">
            {transfers.map((item) => {
              const isActive =
                item.status === 'queued' ||
                item.status === 'pending_accept' ||
                item.status === 'transferring';
              const progressPct =
                item.size > 0
                  ? Math.min(100, Math.round((item.bytesTransferred / item.size) * 100))
                  : item.status === 'completed'
                  ? 100
                  : 0;
              const etaText = formatEta(item.etaSeconds);
              const extractedUrl =
                item.kind === 'text' && item.textContent
                  ? extractHttpUrl(item.textContent)
                  : null;

              return (
                <li
                  key={item.id}
                  className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface-solid)] p-3 sm:p-3.5 lg:p-4 flex flex-col gap-2"
                >
                  <div className="flex items-center gap-3 lg:gap-4 min-w-0">
                    <TransferThumbnail item={item} />

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs sm:text-sm lg:text-base font-medium text-[var(--text-primary)] truncate">
                          {item.name}
                        </p>
                        <span className="text-[11px] sm:text-xs lg:text-sm text-[var(--text-secondary)] shrink-0 capitalize">
                          {item.direction === 'send' ? 'Sent' : 'Received'}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap text-[11px] sm:text-xs lg:text-sm text-[var(--text-secondary)] tabular-nums">
                        {item.kind === 'file' ? (
                          <span>
                            {formatBytes(item.bytesTransferred)} / {formatBytes(item.size)}
                          </span>
                        ) : (
                          <span>{formatBytes(item.size)}</span>
                        )}

                        {item.status === 'transferring' && item.speedBps > 0 && (
                          <span>· {formatSpeed(item.speedBps)}</span>
                        )}
                        {item.status === 'transferring' && etaText && (
                          <span>· {etaText}</span>
                        )}
                        {item.status === 'pending_accept' && (
                          <span>· Waiting for acceptance…</span>
                        )}
                        {item.status === 'declined' && <span>· Declined</span>}
                        {item.status === 'cancelled' && <span>· Cancelled</span>}
                        {item.status === 'error' && (
                          <span>· {item.error ?? 'Failed'}</span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 lg:gap-2 shrink-0">
                      {(item.status === 'pending_accept' || item.status === 'queued') && (
                        <span className="hex-orbit-loader" aria-hidden="true" />
                      )}

                      {isActive && (
                        <button
                          type="button"
                          onClick={() => onCancelTransfer(item.id)}
                          aria-label={`Cancel ${item.name}`}
                          className="rounded-full p-1.5 lg:p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-page)] transition-colors"
                        >
                          <X className="w-4 h-4 lg:w-5 lg:h-5" />
                        </button>
                      )}

                      {item.status === 'completed' && item.kind === 'file' && item.downloadUrl && (
                        <a
                          href={item.downloadUrl}
                          download={item.name}
                          aria-label={`Download ${item.name}`}
                          className="hex-btn-secondary inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] px-2.5 py-1 lg:px-3.5 lg:py-1.5 text-xs lg:text-sm font-medium hover:bg-[var(--accent)] hover:text-white"
                        >
                          <Download className="w-3.5 h-3.5 lg:w-4 lg:h-4" aria-hidden="true" />
                          <span className="hidden sm:inline">Save</span>
                        </a>
                      )}

                      {item.status === 'completed' && item.kind === 'text' && item.textContent && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleCopyText(item.id, item.textContent ?? '')}
                            aria-label="Copy text"
                            className="hex-btn-secondary inline-flex items-center gap-1 rounded-full border border-[var(--border-hairline)] px-2.5 py-1 lg:px-3.5 lg:py-1.5 text-xs lg:text-sm font-medium text-[var(--text-primary)] hover:border-[var(--sage)]"
                          >
                            {copiedId === item.id ? (
                              <Check className="hex-pop-in w-3.5 h-3.5 lg:w-4 lg:h-4 text-[var(--sage)]" strokeWidth={2.5} aria-hidden="true" />
                            ) : (
                              <Copy className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-[var(--sage)]" aria-hidden="true" />
                            )}
                            <span className="hidden sm:inline">
                              {copiedId === item.id ? 'Copied' : 'Copy'}
                            </span>
                          </button>
                          {extractedUrl && (
                            <a
                              href={extractedUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="hex-btn-secondary inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] px-2.5 py-1 lg:px-3.5 lg:py-1.5 text-xs lg:text-sm font-medium hover:bg-[var(--accent)] hover:text-white"
                            >
                              <ExternalLink className="w-3.5 h-3.5 lg:w-4 lg:h-4" aria-hidden="true" />
                              <span className="hidden sm:inline">Open Link</span>
                            </a>
                          )}
                        </>
                      )}

                      {item.status === 'completed' && (
                        <span
                          aria-label="Completed"
                          className="hex-pop-in w-6 h-6 lg:w-7 lg:h-7 rounded-full bg-[var(--sage)]/25 text-[var(--text-primary)] flex items-center justify-center"
                        >
                          <Check className="w-3.5 h-3.5 lg:w-4 lg:h-4" strokeWidth={2.5} aria-hidden="true" />
                        </span>
                      )}
                    </div>
                  </div>

                  {item.kind === 'text' && item.textContent && (
                    <p className="text-xs sm:text-sm lg:text-base text-[var(--text-primary)] bg-[var(--bg-page)] rounded-xl px-3 py-2 lg:px-4 lg:py-2.5 break-words line-clamp-3">
                      {item.textContent}
                    </p>
                  )}

                  {isActive && (
                    <div className="w-full h-1.5 lg:h-2 rounded-full bg-[var(--bg-page)] overflow-hidden">
                      <div
                        className={`h-full rounded-full bg-[var(--accent)] transition-[width] duration-150 ${
                          item.status === 'transferring' ? 'hex-progress-bar' : ''
                        }`}
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
