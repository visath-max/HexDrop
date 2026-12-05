import type { DeviceIdentity, FestivalKind } from '../types/hexdrop';
import { DeviceControls } from './DeviceControls';
import { FestivalLogoDecor } from './FestivalLogoDecor';
import { useThemeState } from './ThemeToggle';

interface TopBarProps {
  device: DeviceIdentity;
  onRenameDevice: (name: string) => void;
  canInstall: boolean;
  onInstall: () => void;
  festival?: FestivalKind | null;
  onNavigateHome?: () => void;
}

export function TopBar({
  device,
  onRenameDevice,
  canInstall,
  onInstall,
  festival = null,
  onNavigateHome
}: TopBarProps) {
  const [isDark] = useThemeState();

  return (
    <header
      className={`w-full h-12 min-[320px]:h-16 md:h-20 border-b bg-[var(--bg-surface)] backdrop-blur-xl sticky top-0 z-30 ${
        festival ? 'border-[var(--festive-ring)]' : 'border-[var(--border-hairline)]'
      }`}
    >
      <div className="max-w-6xl 2xl:max-w-7xl mx-auto h-full px-3 sm:px-6 md:px-8 lg:px-10 flex items-center justify-center md:justify-between gap-4">
        <a
          href="/"
          aria-label="HexDrop Home"
          onClick={(e) => {
            if (!onNavigateHome) return;
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
              return;
            }
            e.preventDefault();
            onNavigateHome();
          }}
          className={`relative inline-flex items-center rounded-xl shrink-0 ${
            festival && festival !== 'christmas' ? 'md:ml-6' : ''
          }`}
        >
          <img
            src={isDark ? '/wordmark-dark.png' : '/wordmark.png'}
            alt="HexDrop"
            draggable={false}
            className="h-6 min-[320px]:h-8 min-[375px]:h-10 sm:h-9 md:h-10 lg:h-11 2xl:h-12 w-auto object-contain select-none"
          />
          <FestivalLogoDecor festival={festival} />
        </a>

        <div className="hidden md:flex items-center shrink-0">
          <DeviceControls
            device={device}
            onRenameDevice={onRenameDevice}
            canInstall={canInstall}
            onInstall={onInstall}
          />
        </div>
      </div>
    </header>
  );
}
