import { useEffect, useRef } from 'react';
import { File as FileIcon } from 'lucide-react';
import type { IncomingPrompt } from '../types/hexdrop';
import { formatBytes } from '../utils/formatters';
import { CardSnowCap } from './CardSnowCap';
import { DeviceIcon } from './DeviceIcon';

interface IncomingModalProps {
  prompt: IncomingPrompt | null;
  snowActive?: boolean;
  onAccept: () => void;
  onDecline: () => void;
}

export function IncomingModal({
  prompt,
  snowActive = false,
  onAccept,
  onDecline
}: IncomingModalProps) {
  const acceptRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!prompt) {
      return;
    }
    acceptRef.current?.focus();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onDecline();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [prompt, onDecline]);

  if (!prompt) {
    return null;
  }

  const totalSize = prompt.files.reduce((sum, f) => sum + f.size, 0);
  const previewFile = prompt.files.find((f) => Boolean(f.previewDataUrl));
  const visibleFiles = prompt.files.slice(0, 4);
  const remainingCount = Math.max(0, prompt.files.length - visibleFiles.length);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="incoming-drop-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/45 backdrop-blur-md"
    >
      <div className="hex-modal-in glass-surface relative w-full max-w-sm sm:max-w-md md:max-w-lg 2xl:max-w-xl rounded-3xl p-4 sm:p-6 lg:p-8 shadow-2xl flex flex-col items-center text-center gap-4 lg:gap-5">
        <CardSnowCap active={snowActive} seed={1.2} />
        <div className="inline-flex items-center gap-2 rounded-full bg-[var(--sage)]/20 border border-[var(--sage)]/35 text-[var(--text-primary)] px-3.5 py-1.5 text-xs sm:text-sm lg:text-base font-medium">
          <DeviceIcon kind={prompt.senderKind} className="w-4 h-4 lg:w-5 lg:h-5 text-[var(--accent)] shrink-0" />
          <span className="truncate max-w-[220px]">{prompt.senderName}</span>
        </div>

        <div className="space-y-1">
          <h2 id="incoming-drop-title" className="text-lg sm:text-xl lg:text-2xl font-semibold text-[var(--text-primary)]">
            Incoming Drop
          </h2>
          <p className="text-xs sm:text-sm lg:text-base text-[var(--text-secondary)] tabular-nums">
            {prompt.files.length === 1
              ? `${prompt.files[0].name} · ${formatBytes(totalSize)}`
              : `${prompt.files.length} files · ${formatBytes(totalSize)}`}
          </p>
        </div>

        {previewFile?.previewDataUrl ? (
          <div className="w-full max-h-52 sm:max-h-60 lg:max-h-72 rounded-2xl overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-surface-solid)] flex items-center justify-center">
            <img
              src={previewFile.previewDataUrl}
              alt={previewFile.name}
              className="max-h-52 sm:max-h-60 lg:max-h-72 w-auto object-contain"
            />
          </div>
        ) : (
          <div className="w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface-solid)] p-3 lg:p-4 space-y-2 text-left">
            {visibleFiles.map((file) => (
              <div key={file.id} className="flex items-center justify-between gap-2 text-xs sm:text-sm lg:text-base">
                <span className="inline-flex items-center gap-2 min-w-0 text-[var(--text-primary)]">
                  <FileIcon className="w-4 h-4 lg:w-5 lg:h-5 text-[var(--sage)] shrink-0" aria-hidden="true" />
                  <span className="truncate">{file.name}</span>
                </span>
                <span className="text-[var(--text-secondary)] shrink-0 tabular-nums">
                  {formatBytes(file.size)}
                </span>
              </div>
            ))}
            {remainingCount > 0 && (
              <p className="text-xs lg:text-sm text-[var(--text-secondary)] pt-0.5">
                +{remainingCount} more
              </p>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 w-full pt-1">
          <button
            type="button"
            onClick={onDecline}
            className="hex-btn-secondary rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface-solid)] hover:border-[var(--sage)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] font-medium py-2.5 sm:py-3 lg:py-3.5 2xl:py-4 text-sm sm:text-base lg:text-lg focus-visible:outline-[3px] focus-visible:outline-[var(--accent)]"
          >
            Decline
          </button>
          <button
            ref={acceptRef}
            type="button"
            onClick={onAccept}
            className="hex-btn-primary rounded-2xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-semibold py-2.5 sm:py-3 lg:py-3.5 2xl:py-4 text-sm sm:text-base lg:text-lg focus-visible:outline-[3px] focus-visible:outline-[var(--accent)]"
          >
            Accept
          </button>
        </div>
      </div>
    </div>
  );
}
