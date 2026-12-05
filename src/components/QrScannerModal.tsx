import { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, X } from 'lucide-react';
import { isValidPin } from '../utils/formatters';

interface QrScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDetectedPin: (pin: string) => void;
}

function extractPinFromQr(raw: string): string | null {
  const trimmed = raw.trim();
  if (isValidPin(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    const paramPin = parsed.searchParams.get('pin');
    if (paramPin && isValidPin(paramPin)) {
      return paramPin;
    }
  } catch {
    const match = trimmed.match(/pin=(\d{4})/);
    if (match && isValidPin(match[1])) {
      return match[1];
    }
  }
  const digitsMatch = trimmed.match(/\b(\d{4})\b/);
  if (digitsMatch && isValidPin(digitsMatch[1])) {
    return digitsMatch[1];
  }
  return null;
}

export function QrScannerModal({ isOpen, onClose, onDetectedPin }: QrScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    let cancelled = false;
    let stream: MediaStream | null = null;
    let rafId = 0;
    let lastScanTime = 0;

    const stopStream = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
      }
      if (stream) {
        for (const track of stream.getTracks()) {
          track.stop();
        }
        stream = null;
      }
    };

    const startCamera = async () => {
      setErrorMessage(null);
      if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
        setErrorMessage('Camera access is unavailable in this browser.');
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
          audio: false
        });
        if (cancelled) {
          stopStream();
          return;
        }
        const video = videoRef.current;
        if (!video) {
          return;
        }
        video.srcObject = stream;
        await video.play();

        const scanFrame = (timestamp: number) => {
          if (cancelled) {
            return;
          }
          if (timestamp - lastScanTime >= 120) {
            lastScanTime = timestamp;
            const canvas = canvasRef.current;
            if (canvas && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.videoWidth > 0) {
              canvas.width = video.videoWidth;
              canvas.height = video.videoHeight;
              const ctx = canvas.getContext('2d', { willReadFrequently: true });
              if (ctx) {
                ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
                  inversionAttempts: 'attemptBoth'
                });
                if (decoded?.data) {
                  const pin = extractPinFromQr(decoded.data);
                  if (pin) {
                    stopStream();
                    onDetectedPin(pin);
                    onClose();
                    return;
                  }
                }
              }
            }
          }
          rafId = requestAnimationFrame(scanFrame);
        };

        rafId = requestAnimationFrame(scanFrame);
      } catch (err) {
        if (!cancelled) {
          const message = err instanceof Error ? err.message : 'Unable to start camera.';
          setErrorMessage(message);
        }
      }
    };

    void startCamera();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      cancelled = true;
      window.removeEventListener('keydown', handleKeyDown);
      stopStream();
    };
  }, [isOpen, onClose, onDetectedPin]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-scanner-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/55 backdrop-blur-md"
    >
      <div className="hex-modal-in glass-surface w-full max-w-sm sm:max-w-md rounded-3xl p-4 sm:p-6 shadow-2xl flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-[var(--text-primary)]">
            <Camera className="w-5 h-5 text-[var(--accent)]" aria-hidden="true" />
            <h2 id="qr-scanner-title" className="text-base sm:text-lg font-semibold">
              Scan Pairing QR
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close scanner"
            className="rounded-full p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-solid)] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-black border border-[var(--border-hairline)] flex items-center justify-center">
          {errorMessage ? (
            <p className="px-4 text-center text-sm text-white/80">{errorMessage}</p>
          ) : (
            <>
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                className="w-full h-full object-cover"
              />
              <div className="pointer-events-none absolute inset-8 rounded-2xl border-2 border-[var(--accent)]/80 overflow-hidden">
                <span className="hex-scan-beam" aria-hidden="true" />
              </div>
            </>
          )}
          <canvas ref={canvasRef} className="hidden" />
        </div>

        <p className="text-center text-xs sm:text-sm text-[var(--text-secondary)]">
          Point the camera at a HexDrop QR code to connect automatically.
        </p>
      </div>
    </div>
  );
}
