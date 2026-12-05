import { lazy, Suspense } from 'react';
import { ArrowLeft, CircleDot, Disc3, Gamepad2, Grid3X3, X } from 'lucide-react';
import type { GameId, GameMessage, TransferItem } from '../types/hexdrop';
import { formatEta, formatSpeed } from '../utils/formatters';

const InfinityTicTacToe = lazy(() =>
  import('./games/InfinityTicTacToe').then((m) => ({ default: m.InfinityTicTacToe }))
);
const BasketballGame = lazy(() =>
  import('./games/BasketballGame').then((m) => ({ default: m.BasketballGame }))
);
const AirHockeyGame = lazy(() =>
  import('./games/AirHockeyGame').then((m) => ({ default: m.AirHockeyGame }))
);

interface GameArcadeModalProps {
  open: boolean;
  activeGame: GameId | null;
  isHost: boolean;
  peerName: string;
  transfers: TransferItem[];
  lastMessage: GameMessage | null;
  onSelectGame: (game: GameId) => void;
  onBackToHub: () => void;
  onClose: () => void;
  onSendMessage: (msg: GameMessage) => void;
}

const GAMES: Array<{
  id: GameId;
  title: string;
  subtitle: string;
  tag: string;
  icon: typeof Grid3X3;
}> = [
  {
    id: 'basketball',
    title: 'Basketball Shootout',
    subtitle: 'Swipe up & swish hoops — 45s 2-player battle',
    tag: 'Arcade Sports',
    icon: CircleDot
  },
  {
    id: 'airhockey',
    title: '3D Ice Air Hockey',
    subtitle: 'Live real-time stadium rink — first to 5 goals',
    tag: 'Real-Time 3D',
    icon: Disc3
  },
  {
    id: 'tictactoe',
    title: 'Infinity Tic-Tac-Toe',
    subtitle: 'Max 3 marks each — zero draws, fast rounds',
    tag: 'Strategy',
    icon: Grid3X3
  }
];

export function GameArcadeModal({
  open,
  activeGame,
  isHost,
  peerName,
  transfers,
  lastMessage,
  onSelectGame,
  onBackToHub,
  onClose,
  onSendMessage
}: GameArcadeModalProps) {
  if (!open) {
    return null;
  }

  const activeTransfer = transfers.find((t) => t.status === 'transferring');
  const activePercent =
    activeTransfer && activeTransfer.size > 0
      ? Math.min(100, Math.round((activeTransfer.bytesTransferred / activeTransfer.size) * 100))
      : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/55 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="HexDrop 2-Player Arcade"
    >
      <div className="glass-surface w-full max-w-md sm:max-w-lg rounded-3xl p-3.5 sm:p-5 flex flex-col gap-3 max-h-[94dvh] overflow-y-auto shadow-2xl">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {activeGame ? (
              <button
                type="button"
                onClick={onBackToHub}
                aria-label="Back to games"
                className="w-8 h-8 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface-solid)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] shrink-0"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : (
              <Gamepad2 className="w-5 h-5 text-[var(--accent)] shrink-0" aria-hidden="true" />
            )}
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-semibold text-[var(--text-primary)] truncate">
                {activeGame
                  ? GAMES.find((g) => g.id === activeGame)?.title ?? 'HexDrop Arcade'
                  : 'HexDrop Arcade'}
              </h2>
              <p className="text-[11px] text-[var(--text-secondary)] truncate">
                0 MB local P2P vs {peerName}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close arcade"
            className="w-8 h-8 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface-solid)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {activeTransfer && (
          <div className="rounded-2xl bg-[var(--bg-surface-solid)] border border-[var(--border-hairline)] px-3 py-2 flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-medium text-[var(--text-primary)] truncate">
                {activeTransfer.direction === 'send' ? 'Sending' : 'Receiving'}{' '}
                {activeTransfer.name}
              </span>
              <span className="tabular-nums text-[var(--accent)] font-semibold shrink-0">
                {activePercent}%
                {activeTransfer.speedBps > 0 ? ` · ${formatSpeed(activeTransfer.speedBps)}` : ''}
                {activeTransfer.etaSeconds !== null && activeTransfer.etaSeconds > 0
                  ? ` · ${formatEta(activeTransfer.etaSeconds)}`
                  : ''}
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-[var(--border-hairline)] overflow-hidden">
              <div
                className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-150"
                style={{ width: `${activePercent}%` }}
              />
            </div>
          </div>
        )}

        {!activeGame ? (
          <div className="flex flex-col gap-2.5">
            {GAMES.map((game) => {
              const Icon = game.icon;
              return (
                <button
                  key={game.id}
                  type="button"
                  onClick={() => onSelectGame(game.id)}
                  className="group w-full text-left rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface-solid)] hover:border-[var(--accent)] px-4 py-3.5 flex items-center gap-3.5 transition-colors"
                >
                  <Icon
                    className="w-6 h-6 text-[var(--accent)] shrink-0"
                    strokeWidth={2.2}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[var(--text-primary)] truncate">
                        {game.title}
                      </span>
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[var(--sage-soft)] text-[var(--sage)] shrink-0">
                        {game.tag}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5 truncate">
                      {game.subtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <Suspense
            fallback={
              <div className="py-12 text-center text-xs text-[var(--text-secondary)]">
                Loading game…
              </div>
            }
          >
            {activeGame === 'tictactoe' && (
              <InfinityTicTacToe
                isHost={isHost}
                peerName={peerName}
                lastMessage={lastMessage}
                onSendMessage={onSendMessage}
              />
            )}
            {activeGame === 'basketball' && (
              <BasketballGame
                isHost={isHost}
                peerName={peerName}
                lastMessage={lastMessage}
                onSendMessage={onSendMessage}
              />
            )}
            {activeGame === 'airhockey' && (
              <AirHockeyGame
                isHost={isHost}
                peerName={peerName}
                lastMessage={lastMessage}
                onSendMessage={onSendMessage}
              />
            )}
          </Suspense>
        )}
      </div>
    </div>
  );
}
