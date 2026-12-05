import { ArrowLeft, Download, Link2, Send, Wifi } from 'lucide-react';
import { CardSnowCap } from './CardSnowCap';

interface GuidePageProps {
  snowActive?: boolean;
  onBack: () => void;
}

export function GuidePage({ snowActive = false, onBack }: GuidePageProps) {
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
        <CardSnowCap active={snowActive} seed={0.9} />

        <header className="space-y-2 border-b border-[var(--border-hairline)] pb-5">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
            HexDrop User Guide
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
            Share files, photos, and links directly across phones, laptops, tablets, and Smart TVs in seconds.
          </p>
        </header>

        <section className="space-y-3">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
              <Link2 className="w-4 h-4" aria-hidden="true" />
            </span>
            <h2 className="text-base sm:text-lg font-semibold text-[var(--text-primary)]">
              1. Connect Two Devices
            </h2>
          </div>
          <p className="text-xs sm:text-sm md:text-base text-[var(--text-secondary)] leading-relaxed">
            Open HexDrop on both devices and pair using any method that is fastest for you:
          </p>
          <ul className="space-y-2 text-xs sm:text-sm md:text-base text-[var(--text-secondary)] leading-relaxed list-disc pl-5">
            <li>
              <strong className="text-[var(--text-primary)] font-medium">4-Digit PIN:</strong>{' '}
              Enter the receiving device&apos;s 4-digit PIN and tap Connect.
            </li>
            <li>
              <strong className="text-[var(--text-primary)] font-medium">QR Code Scan:</strong>{' '}
              Tap Scan QR (or use your phone camera) to scan the on-screen QR code and connect automatically.
            </li>
            <li>
              <strong className="text-[var(--text-primary)] font-medium">Nearby Devices:</strong>{' '}
              Devices on the same Wi-Fi or mobile hotspot appear automatically under Nearby Devices — tap once to connect.
            </li>
            <li>
              <strong className="text-[var(--text-primary)] font-medium">Android NFC Tap:</strong>{' '}
              On supported Android browsers, use NFC Share and NFC Tap to pair by touching devices together.
            </li>
          </ul>
        </section>

        <section className="space-y-3">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-[var(--sage)]/20 text-[var(--accent)] flex items-center justify-center shrink-0">
              <Send className="w-4 h-4" aria-hidden="true" />
            </span>
            <h2 className="text-base sm:text-lg font-semibold text-[var(--text-primary)]">
              2. Send Files, Photos &amp; Links
            </h2>
          </div>
          <ul className="space-y-2 text-xs sm:text-sm md:text-base text-[var(--text-secondary)] leading-relaxed list-disc pl-5">
            <li>
              <strong className="text-[var(--text-primary)] font-medium">Files &amp; Photos:</strong>{' '}
              Drag and drop onto the stage, tap Choose Files to pick multiple files at once, or press Ctrl+V to paste clipboard images directly.
            </li>
            <li>
              <strong className="text-[var(--text-primary)] font-medium">Instant Text &amp; Links:</strong>{' '}
              Type or tap Paste &amp; Send to deliver notes and URLs immediately with one-tap Copy and Open Link actions.
            </li>
            <li>
              <strong className="text-[var(--text-primary)] font-medium">Live Progress &amp; Control:</strong>{' '}
              Recipients review an Accept/Decline prompt before transfers start. Watch live MB/s transfer speed and ETA, or cancel any active item with X.
            </li>
          </ul>
        </section>

        <section className="space-y-3">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
              <Wifi className="w-4 h-4" aria-hidden="true" />
            </span>
            <h2 className="text-base sm:text-lg font-semibold text-[var(--text-primary)]">
              3. Zero Internet MB Over Wi-Fi
            </h2>
          </div>
          <p className="text-xs sm:text-sm md:text-base text-[var(--text-secondary)] leading-relaxed">
            When both devices share the same home Wi-Fi or a personal mobile hotspot, WebRTC routes file bytes directly across your local Wi-Fi at full local network speed without consuming mobile data for the file transfer.
          </p>
          <p className="text-xs sm:text-sm md:text-base text-[var(--text-secondary)] leading-relaxed">
            If a public, office, or college Wi-Fi network enables AP isolation and blocks direct peer connections, switch both devices to a personal mobile hotspot for instant direct pairing.
          </p>
        </section>

        <section className="space-y-3">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-[var(--sage)]/20 text-[var(--accent)] flex items-center justify-center shrink-0">
              <Download className="w-4 h-4" aria-hidden="true" />
            </span>
            <h2 className="text-base sm:text-lg font-semibold text-[var(--text-primary)]">
              4. Install HexDrop as an App (PWA)
            </h2>
          </div>
          <ul className="space-y-2 text-xs sm:text-sm md:text-base text-[var(--text-secondary)] leading-relaxed list-disc pl-5">
            <li>
              <strong className="text-[var(--text-primary)] font-medium">Android Chrome:</strong>{' '}
              Tap the Install button in the header or open the browser menu and select Install app.
            </li>
            <li>
              <strong className="text-[var(--text-primary)] font-medium">iPhone &amp; iPad Safari:</strong>{' '}
              Tap the Share icon at the bottom of Safari and choose Add to Home Screen.
            </li>
            <li>
              <strong className="text-[var(--text-primary)] font-medium">Desktop &amp; Smart TV:</strong>{' '}
              Click Install in the HexDrop header or browser address bar for a dedicated standalone window with full keyboard and D-pad focus support.
            </li>
          </ul>
        </section>
      </div>
    </article>
  );
}
