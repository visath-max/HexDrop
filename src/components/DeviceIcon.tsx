import type { LucideIcon } from 'lucide-react';
import { Laptop, Smartphone, Tablet, Tv, Watch } from 'lucide-react';
import type { DeviceKind } from '../types/hexdrop';

const DEVICE_ICON_MAP: Record<DeviceKind, LucideIcon> = {
  watch: Watch,
  iphone: Smartphone,
  phone: Smartphone,
  tablet: Tablet,
  laptop: Laptop,
  tv: Tv
};

interface DeviceIconProps {
  kind: DeviceKind;
  className?: string;
  filled?: boolean;
}

function FilledDeviceSvg({ kind, className }: { kind: DeviceKind; className: string }) {
  if (kind === 'laptop') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
        <rect x="3" y="4" width="18" height="12" rx="2" fill="currentColor" />
        <rect x="5" y="6" width="14" height="8" rx="0.8" fill="var(--bg-surface-solid)" opacity="0.22" />
        <path d="M1.5 18.5C1.5 17.67 2.17 17 3 17H21C21.83 17 22.5 17.67 22.5 18.5C22.5 19.33 21.83 20 21 20H3C2.17 20 1.5 19.33 1.5 18.5Z" fill="currentColor" />
      </svg>
    );
  }
  if (kind === 'tablet') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
        <rect x="4" y="2" width="16" height="20" rx="2.5" fill="currentColor" />
        <rect x="6" y="4.5" width="12" height="13.5" rx="0.8" fill="var(--bg-surface-solid)" opacity="0.22" />
        <circle cx="12" cy="19.8" r="0.9" fill="var(--bg-surface-solid)" />
      </svg>
    );
  }
  if (kind === 'tv') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
        <rect x="2" y="4" width="20" height="13" rx="2.2" fill="currentColor" />
        <rect x="4" y="6" width="16" height="9" rx="0.8" fill="var(--bg-surface-solid)" opacity="0.22" />
        <path d="M8 20H16" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M12 17V20" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === 'watch') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
        <path d="M9 2H15L15.8 6H8.2L9 2Z" fill="currentColor" opacity="0.85" />
        <path d="M8.2 18H15.8L15 22H9L8.2 18Z" fill="currentColor" opacity="0.85" />
        <rect x="6" y="5.5" width="12" height="13" rx="3" fill="currentColor" />
        <rect x="8" y="7.5" width="8" height="9" rx="1.4" fill="var(--bg-surface-solid)" opacity="0.22" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
      <rect x="6" y="2" width="12" height="20" rx="2.6" fill="currentColor" />
      <rect x="7.8" y="4.8" width="8.4" height="13.2" rx="0.8" fill="var(--bg-surface-solid)" opacity="0.22" />
      <rect x="10" y="19.3" width="4" height="1.1" rx="0.55" fill="var(--bg-surface-solid)" />
    </svg>
  );
}

export function DeviceIcon({ kind, className = 'w-4 h-4', filled = false }: DeviceIconProps) {
  if (filled) {
    return <FilledDeviceSvg kind={kind} className={className} />;
  }
  const Icon = DEVICE_ICON_MAP[kind] ?? Smartphone;
  return <Icon className={className} aria-hidden="true" />;
}
