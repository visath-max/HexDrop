import { useEffect, useRef, useState } from 'react';
import { Check, Pencil } from 'lucide-react';
import type { DeviceIdentity } from '../types/hexdrop';
import { DeviceIcon } from './DeviceIcon';
import { ThemeToggleButton } from './ThemeToggle';

interface DeviceControlsProps {
  device: DeviceIdentity;
  onRenameDevice: (name: string) => void;
  canInstall: boolean;
  onInstall: () => void;
}

export function DeviceControls({
  device,
  onRenameDevice,
  canInstall,
  onInstall
}: DeviceControlsProps) {
  const [editingDevice, setEditingDevice] = useState(false);
  const [draftName, setDraftName] = useState(device.name);
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraftName(device.name);
  }, [device.name]);

  useEffect(() => {
    if (editingDevice) {
      nameInputRef.current?.focus();
      nameInputRef.current?.select();
    }
  }, [editingDevice]);

  const commitDeviceName = () => {
    const trimmed = draftName.trim();
    if (trimmed && trimmed !== device.name) {
      onRenameDevice(trimmed);
    } else {
      setDraftName(device.name);
    }
    setEditingDevice(false);
  };

  return (
    <div className="flex flex-wrap items-center justify-center md:justify-end gap-2.5 sm:gap-3">
      {editingDevice ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            commitDeviceName();
          }}
          className="inline-flex items-center gap-2 rounded-full bg-[var(--bg-surface-solid)] border border-[var(--accent)] px-3.5 py-1.5 shadow-sm max-w-full"
        >
          <DeviceIcon kind={device.kind} className="w-4 h-4 text-[var(--accent)] shrink-0" />
          <input
            ref={nameInputRef}
            type="text"
            value={draftName}
            maxLength={32}
            aria-label="Device name"
            onChange={(e) => setDraftName(e.target.value)}
            onBlur={commitDeviceName}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setDraftName(device.name);
                setEditingDevice(false);
              }
            }}
            className="w-32 sm:w-40 bg-transparent text-xs sm:text-sm font-medium text-[var(--text-primary)] outline-none"
          />
          <button
            type="submit"
            aria-label="Save device name"
            className="p-0.5 rounded-full text-[var(--accent)] hover:bg-[var(--accent-soft)] transition-colors shrink-0"
          >
            <Check className="w-4 h-4" />
          </button>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setEditingDevice(true)}
          aria-label="Rename this device"
          title="Tap to rename this device"
          className="inline-flex items-center gap-2 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] hover:border-[var(--sage)] px-3.5 py-1.5 text-xs sm:text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors max-w-full"
        >
          <DeviceIcon kind={device.kind} className="w-4 h-4 text-[var(--accent)] shrink-0" />
          <span className="truncate">
            This device: <strong className="font-semibold text-[var(--text-primary)]">{device.name}</strong>
          </span>
          <Pencil className="w-3.5 h-3.5 text-[var(--sage)] shrink-0" aria-hidden="true" />
        </button>
      )}

      <ThemeToggleButton />

      {canInstall && (
        <button
          type="button"
          onClick={onInstall}
          aria-label="Install HexDrop app"
          className="hex-install-btn"
        >
          <div className="hex-install-outer">
            <div className="hex-install-inner">
              <span>Install App</span>
            </div>
          </div>
        </button>
      )}
    </div>
  );
}
