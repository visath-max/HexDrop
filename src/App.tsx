import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AmbienceOverlay } from './components/AmbienceOverlay';
import { DropStage } from './components/DropStage';
import { Footer, type AppRoute } from './components/Footer';
import { GameArcadeModal } from './components/GameArcadeModal';
import { GuidePage } from './components/GuidePage';
import { IncomingModal } from './components/IncomingModal';
import { PairPanel } from './components/PairPanel';
import { PolicyPage } from './components/PolicyPage';
import { QrScannerModal } from './components/QrScannerModal';
import { ToastPopup, type ToastData, type ToastVariant } from './components/ToastPopup';
import { TopBar } from './components/TopBar';
import { useHexDrop } from './hooks/useHexDrop';
import { resolveAmbience } from './utils/ambience';
import { isValidPin } from './utils/formatters';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function parsePathname(pathname: string): AppRoute {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  if (normalized === '/guide') {
    return '/guide';
  }
  if (normalized === '/policy') {
    return '/policy';
  }
  return '/';
}

export function App() {
  const {
    device,
    setDeviceName,
    myPin,
    roomUrl,
    connectionState,
    connectionRoute,
    connectionError,
    peerDevice,
    nearbyPeers,
    transfers,
    incomingPrompt,
    nfcSupported,
    nfcStatus,
    isHost,
    incomingGameInvite,
    activeGame,
    lastGameMessage,
    connectWithPin,
    disconnect,
    regeneratePin,
    sendFiles,
    sendText,
    acceptIncoming,
    declineIncoming,
    cancelTransfer,
    clearCompleted,
    startNfcShare,
    startNfcScan,
    inviteGame,
    acceptGameInvite,
    declineGameInvite,
    closeGame,
    sendGameMessage
  } = useHexDrop();

  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window !== 'undefined' ? parsePathname(window.location.pathname) : '/'
  );
  const [scannerOpen, setScannerOpen] = useState(false);
  const [arcadeOpen, setArcadeOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [toast, setToast] = useState<ToastData | null>(null);
  const toastIdRef = useRef(1);

  const { active, festival, snowEnabled } = useMemo(() => resolveAmbience('auto'), []);

  const navigate = useCallback((nextRoute: AppRoute) => {
    setRoute(nextRoute);
    if (typeof window !== 'undefined') {
      if (parsePathname(window.location.pathname) !== nextRoute) {
        window.history.pushState({}, '', nextRoute);
      }
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setRoute(parsePathname(window.location.pathname));
      window.scrollTo({ top: 0, behavior: 'instant' });
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') {
      return;
    }
    if (active) {
      document.documentElement.dataset.ambience = active;
    } else {
      delete document.documentElement.dataset.ambience;
    }
  }, [active]);

  const showToast = useCallback((message: string, variant: ToastVariant = 'info') => {
    const id = toastIdRef.current++;
    setToast({ id, message, variant });
  }, []);

  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const handleAppInstalled = () => {
      setInstallPrompt(null);
      showToast('HexDrop installed', 'success');
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, [showToast]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const pin = params.get('pin')?.trim() ?? '';
    const hasShareTarget = Boolean(
      params.get('title')?.trim() || params.get('text')?.trim() || params.get('url')?.trim()
    );

    if (hasShareTarget && isValidPin(pin)) {
      showToast(`Shared content queued for PIN ${pin}`, 'info');
    } else if (hasShareTarget) {
      showToast('Shared content ready — connect to a device to send', 'info');
    } else if (isValidPin(pin)) {
      showToast(`Connecting to PIN ${pin}…`, 'info');
    }
  }, [showToast]);

  useEffect(() => {
    if (connectionError) {
      showToast(connectionError, 'error');
    }
  }, [connectionError, showToast]);

  useEffect(() => {
    if (nfcStatus) {
      showToast(nfcStatus, 'info');
    }
  }, [nfcStatus, showToast]);

  useEffect(() => {
    if (connectionState === 'connected') {
      setToast((current) => (current?.variant === 'error' ? null : current));
    }
  }, [connectionState]);

  useEffect(() => {
    if (!toast) {
      return;
    }
    const timeoutMs = toast.variant === 'error' ? 7000 : 4000;
    const timer = window.setTimeout(() => {
      setToast((current) => (current?.id === toast.id ? null : current));
    }, timeoutMs);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const handleInstall = useCallback(async () => {
    if (!installPrompt) {
      return;
    }
    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setInstallPrompt(null);
      }
    } catch {
      setInstallPrompt(null);
    }
  }, [installPrompt]);

  const handleDetectedPin = useCallback(
    (pin: string) => {
      showToast(`Connecting to PIN ${pin}…`, 'info');
      void connectWithPin(pin);
    },
    [connectWithPin, showToast]
  );

  const isSubPage = route === '/guide' || route === '/policy';

  return (
    <div
      style={{ backgroundImage: 'var(--bg-backdrop)' }}
      className="min-h-dvh flex flex-col bg-[var(--bg-page)] text-[var(--text-primary)] relative transition-colors"
    >
      <AmbienceOverlay active={active} snowEnabled={snowEnabled} forceMotion={false} />

      <div className="relative z-10 min-h-dvh flex flex-col">
        <TopBar
          device={device}
          onRenameDevice={setDeviceName}
          canInstall={installPrompt !== null}
          onInstall={handleInstall}
          festival={festival}
          onNavigateHome={() => navigate('/')}
        />

        <ToastPopup toast={toast} onDismiss={() => setToast(null)} />

        <main
          className={`flex-1 w-full max-w-6xl 2xl:max-w-7xl mx-auto safe-area-pad flex flex-col py-4 min-[320px]:py-6 sm:py-8 md:px-8 lg:px-10 md:py-10 2xl:py-12 ${
            isSubPage ? 'justify-start' : 'justify-center'
          }`}
        >
          {route === '/guide' ? (
            <GuidePage snowActive={snowEnabled} onBack={() => navigate('/')} />
          ) : route === '/policy' ? (
            <PolicyPage snowActive={snowEnabled} onBack={() => navigate('/')} />
          ) : connectionState === 'connected' ? (
            <DropStage
              peerDevice={peerDevice}
              connectionRoute={connectionRoute}
              transfers={transfers}
              snowActive={snowEnabled}
              incomingGameInvite={incomingGameInvite}
              onOpenArcade={() => setArcadeOpen(true)}
              onAcceptGameInvite={() => {
                acceptGameInvite();
                setArcadeOpen(true);
              }}
              onDeclineGameInvite={declineGameInvite}
              onDisconnect={disconnect}
              onSendFiles={sendFiles}
              onSendText={sendText}
              onCancelTransfer={cancelTransfer}
              onClearCompleted={clearCompleted}
            />
          ) : (
            <PairPanel
              device={device}
              onRenameDevice={setDeviceName}
              myPin={myPin}
              roomUrl={roomUrl}
              connectionState={connectionState}
              peerDevice={peerDevice}
              nearbyPeers={nearbyPeers}
              nfcSupported={nfcSupported}
              ambience={active}
              snowActive={snowEnabled}
              canInstall={installPrompt !== null}
              onInstall={handleInstall}
              onConnectWithPin={connectWithPin}
              onRegeneratePin={regeneratePin}
              onOpenScanner={() => setScannerOpen(true)}
              onStartNfcShare={startNfcShare}
              onStartNfcScan={startNfcScan}
              onDisconnect={disconnect}
              onNotify={showToast}
            />
          )}
        </main>

        <Footer currentRoute={route} onNavigate={navigate} />
      </div>

      <IncomingModal
        prompt={incomingPrompt}
        snowActive={snowEnabled}
        onAccept={acceptIncoming}
        onDecline={declineIncoming}
      />

      <QrScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetectedPin={handleDetectedPin}
      />

      <GameArcadeModal
        open={connectionState === 'connected' && (arcadeOpen || activeGame !== null)}
        activeGame={activeGame}
        isHost={isHost}
        peerName={peerDevice?.name ?? 'Peer'}
        transfers={transfers}
        lastMessage={lastGameMessage}
        onSelectGame={(game) => {
          setArcadeOpen(true);
          inviteGame(game);
        }}
        onBackToHub={() => {
          closeGame();
          setArcadeOpen(true);
        }}
        onClose={() => {
          closeGame();
          setArcadeOpen(false);
        }}
        onSendMessage={sendGameMessage}
      />
    </div>
  );
}

export default App;
