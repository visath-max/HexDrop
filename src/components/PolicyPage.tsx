import { ArrowLeft, FileText, Lock, ShieldCheck } from 'lucide-react';
import { CardSnowCap } from './CardSnowCap';

interface PolicyPageProps {
  snowActive?: boolean;
  onBack: () => void;
}

export function PolicyPage({ snowActive = false, onBack }: PolicyPageProps) {
  return (
    <article className="w-full max-w-3xl mx-auto flex flex-col gap-4 sm:gap-6">
      <div>
        <button
          type="button"
          onClick={onBack}
          className="hex-btn-secondary inline-flex items-center gap-2 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] hover:border-[var(--sage)] px-4 py-2 text-xs sm:text-sm font-medium text-[var(--text-primary)]"
        >
          <ArrowLeft className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
          <span>Back to HexDrop</span>
        </button>
      </div>

      <div className="glass-surface relative rounded-3xl p-5 sm:p-8 lg:p-10 space-y-6 sm:space-y-8">
        <CardSnowCap active={snowActive} seed={1.4} />

        <header className="space-y-2 border-b border-[var(--border-hairline)] pb-5">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
            Privacy, Security &amp; Terms
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
            HexDrop is built around direct peer-to-peer transfers with minimal ephemeral coordination and zero file storage.
          </p>
        </header>

        <section className="space-y-3">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            </span>
            <h2 className="text-base sm:text-lg font-semibold text-[var(--text-primary)]">
              Privacy Policy
            </h2>
          </div>
          <ul className="space-y-2.5 text-xs sm:text-sm md:text-base text-[var(--text-secondary)] leading-relaxed list-disc pl-5">
            <li>
              <strong className="text-[var(--text-primary)] font-medium">Direct Browser-to-Browser Transfers:</strong>{' '}
              Files, photos, and text drops move directly between connected devices over WebRTC DataChannels. Your files never upload to or remain on any server.
            </li>
            <li>
              <strong className="text-[var(--text-primary)] font-medium">Ephemeral Signaling:</strong>{' '}
              4-digit PIN rooms use Firebase Cloud Firestore solely to exchange temporary WebRTC connection handshakes (SDP and ICE candidates). Rooms are cleared when you disconnect or leave.
            </li>
            <li>
              <strong className="text-[var(--text-primary)] font-medium">Hashed Nearby Discovery:</strong>{' '}
              To show devices on the same Wi-Fi or hotspot automatically, HexDrop hashes your public network IP using SHA-256 in the browser and shares only that one-way hash for presence matching.
            </li>
            <li>
              <strong className="text-[var(--text-primary)] font-medium">Local Preferences Only:</strong>{' '}
              Your device name and Light/Dark theme preference are stored strictly in your browser&apos;s localStorage. HexDrop requires no account, shows no ads, and runs no third-party analytics or tracking.
            </li>
          </ul>
        </section>

        <section className="space-y-3">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-[var(--sage)]/20 text-[var(--accent)] flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4" aria-hidden="true" />
            </span>
            <h2 className="text-base sm:text-lg font-semibold text-[var(--text-primary)]">
              Security &amp; Encryption
            </h2>
          </div>
          <ul className="space-y-2.5 text-xs sm:text-sm md:text-base text-[var(--text-secondary)] leading-relaxed list-disc pl-5">
            <li>
              <strong className="text-[var(--text-primary)] font-medium">End-to-End Encrypted Channels:</strong>{' '}
              Every WebRTC peer connection is encrypted in transit using standard DTLS/SCTP encryption directly between the two browsers.
            </li>
            <li>
              <strong className="text-[var(--text-primary)] font-medium">Explicit Recipient Approval:</strong>{' '}
              Incoming file drops display a confirmation modal with sender name, file size, and preview before any file bytes are accepted or saved. You can decline or cancel active transfers at any moment.
            </li>
          </ul>
        </section>

        <section className="space-y-3">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4" aria-hidden="true" />
            </span>
            <h2 className="text-base sm:text-lg font-semibold text-[var(--text-primary)]">
              Terms of Use
            </h2>
          </div>
          <ul className="space-y-2.5 text-xs sm:text-sm md:text-base text-[var(--text-secondary)] leading-relaxed list-disc pl-5">
            <li>
              Use HexDrop only for lawful, consensual file and link sharing between devices you own or have permission to connect with.
            </li>
            <li>
              Direct peer-to-peer connectivity depends on your local network configuration. Strict public or institutional Wi-Fi networks with AP isolation may block direct P2P links; using a personal Wi-Fi or mobile hotspot resolves this.
            </li>
            <li>
              HexDrop is provided as-is and developed by{' '}
              <a
                href="https://thephylax.com"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[var(--text-primary)] hover:text-[var(--accent)] underline decoration-[var(--border-hairline)] underline-offset-4 transition-colors"
              >
                ThePhylax
              </a>
              .
            </li>
          </ul>
        </section>
      </div>
    </article>
  );
}
