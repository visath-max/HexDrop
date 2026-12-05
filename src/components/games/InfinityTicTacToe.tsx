import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, RotateCcw } from 'lucide-react';
import type { GameMessage } from '../../types/hexdrop';

interface InfinityTicTacToeProps {
  isHost: boolean;
  peerName: string;
  lastMessage: GameMessage | null;
  onSendMessage: (msg: GameMessage) => void;
}

type Mark = 'O' | 'X';

const WIN_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6]
];

function findWinner(oQueue: number[], xQueue: number[]): { winner: Mark; line: number[] } | null {
  const oSet = new Set(oQueue);
  const xSet = new Set(xQueue);
  for (const line of WIN_LINES) {
    if (line.every((idx) => oSet.has(idx))) {
      return { winner: 'O', line };
    }
    if (line.every((idx) => xSet.has(idx))) {
      return { winner: 'X', line };
    }
  }
  return null;
}

function MarkSvg({ mark, fading }: { mark: Mark; fading?: boolean }) {
  if (mark === 'O') {
    return (
      <svg
        viewBox="0 0 64 64"
        className={`w-12 h-12 sm:w-14 sm:h-14 transition-all duration-200 ${
          fading ? 'opacity-35 scale-90 animate-pulse' : 'opacity-100 scale-100'
        }`}
        aria-hidden="true"
      >
        <circle
          cx="32"
          cy="32"
          r="21"
          fill="none"
          stroke="#2EE61A"
          strokeWidth="11"
        />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 64 64"
      className={`w-12 h-12 sm:w-14 sm:h-14 transition-all duration-200 ${
        fading ? 'opacity-35 scale-90 animate-pulse' : 'opacity-100 scale-100'
      }`}
      aria-hidden="true"
    >
      <path
        d="M15 15 L49 49 M49 15 L15 49"
        stroke="#F51B4D"
        strokeWidth="11.5"
        strokeLinecap="butt"
      />
    </svg>
  );
}

export function InfinityTicTacToe({
  isHost,
  peerName,
  lastMessage,
  onSendMessage
}: InfinityTicTacToeProps) {
  const myMark: Mark = isHost ? 'O' : 'X';
  const peerMark: Mark = isHost ? 'X' : 'O';
  const [oQueue, setOQueue] = useState<number[]>([]);
  const [xQueue, setXQueue] = useState<number[]>([]);
  const [turn, setTurn] = useState<Mark>('O');
  const [scores, setScores] = useState<{ O: number; X: number }>({ O: 0, X: 0 });
  const [roundResult, setRoundResult] = useState<{ winner: Mark; line: number[] } | null>(null);

  const applyMove = (cell: number, mover: Mark) => {
    if (roundResult) return;
    if (oQueue.includes(cell) || xQueue.includes(cell)) return;

    let nextO = oQueue;
    let nextX = xQueue;

    if (mover === 'O') {
      nextO = [...oQueue, cell];
      if (nextO.length > 3) {
        nextO = nextO.slice(1);
      }
      setOQueue(nextO);
    } else {
      nextX = [...xQueue, cell];
      if (nextX.length > 3) {
        nextX = nextX.slice(1);
      }
      setXQueue(nextX);
    }

    const win = findWinner(nextO, nextX);
    if (win) {
      setRoundResult(win);
      setScores((prev) => ({ ...prev, [win.winner]: prev[win.winner] + 1 }));
    } else {
      setTurn(mover === 'O' ? 'X' : 'O');
    }
  };

  useEffect(() => {
    if (!lastMessage) return;
    if (lastMessage.type === 'ttt_move') {
      if (turn === peerMark && !roundResult) {
        applyMove(lastMessage.cell, peerMark);
      }
    } else if (lastMessage.type === 'game_restart' && lastMessage.game === 'tictactoe') {
      setOQueue([]);
      setXQueue([]);
      setRoundResult(null);
      setTurn((prev) => (prev === 'O' ? 'X' : 'O'));
    }
  }, [lastMessage]);

  const board = useMemo(() => {
    const cells: Array<{ mark: Mark; isOldest: boolean } | null> = Array(9).fill(null);
    oQueue.forEach((idx, pos) => {
      cells[idx] = { mark: 'O', isOldest: oQueue.length === 3 && pos === 0 && !roundResult };
    });
    xQueue.forEach((idx, pos) => {
      cells[idx] = { mark: 'X', isOldest: xQueue.length === 3 && pos === 0 && !roundResult };
    });
    return cells;
  }, [oQueue, xQueue, roundResult]);

  const handleCellClick = (index: number) => {
    if (roundResult || turn !== myMark || board[index]) {
      return;
    }
    applyMove(index, myMark);
    onSendMessage({ type: 'ttt_move', cell: index });
  };

  const handleRestart = () => {
    setOQueue([]);
    setXQueue([]);
    setRoundResult(null);
    setTurn((prev) => (prev === 'O' ? 'X' : 'O'));
    onSendMessage({ type: 'game_restart', game: 'tictactoe' });
  };

  const myScore = isHost ? scores.O : scores.X;
  const peerScore = isHost ? scores.X : scores.O;
  const winSet = useMemo(() => new Set(roundResult?.line ?? []), [roundResult]);

  const isMyTurn = !roundResult && turn === myMark;
  const isPeerTurn = !roundResult && turn === peerMark;

  return (
    <div
      className="w-full max-w-[360px] mx-auto rounded-2xl p-3.5 sm:p-4 flex flex-col items-center gap-3.5 shadow-xl border border-white/10"
      style={{
        background: 'radial-gradient(circle at 50% 0%, #2037A6 0%, #132270 55%, #0B154A 100%)'
      }}
    >
      <div className="w-full grid grid-cols-2 gap-2.5 pt-2">
        <div className="flex flex-col items-center">
          <div
            className={`w-full rounded-2xl px-2.5 pb-2.5 pt-6 relative flex flex-col items-center gap-1 transition-all ${
              isMyTurn
                ? 'bg-[#0C1754] ring-2 ring-[#F5C531] shadow-[0_0_20px_rgba(245,197,49,0.28)]'
                : 'bg-[#0C1754]/80 border border-white/10'
            }`}
          >
            <div
              className={`absolute -top-4 w-9 h-9 rounded-full flex items-center justify-center text-xs font-extrabold text-white shadow-md ${
                isMyTurn ? 'bg-[#1D359E] ring-2 ring-[#F5C531]' : 'bg-[#1A2D85]'
              }`}
            >
              YOU
            </div>
            <span className="text-xs font-bold text-white truncate max-w-full">
              You ({myScore})
            </span>
            <span
              className={`text-base font-black leading-none ${
                myMark === 'O' ? 'text-[#2EE61A]' : 'text-[#F51B4D]'
              }`}
            >
              {myMark}
            </span>
          </div>
          <div className="h-7 flex flex-col items-center justify-center">
            {isMyTurn && (
              <>
                <span className="text-[10px] font-semibold text-white/90 leading-none">
                  Your Turn
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[#F5C531] animate-bounce" aria-hidden="true" />
              </>
            )}
          </div>
        </div>

        <div className="flex flex-col items-center">
          <div
            className={`w-full rounded-2xl px-2.5 pb-2.5 pt-6 relative flex flex-col items-center gap-1 transition-all ${
              isPeerTurn
                ? 'bg-[#0C1754] ring-2 ring-[#F5C531] shadow-[0_0_20px_rgba(245,197,49,0.28)]'
                : 'bg-[#0C1754]/80 border border-white/10'
            }`}
          >
            <div
              className={`absolute -top-4 w-9 h-9 rounded-full flex items-center justify-center text-xs font-extrabold text-white shadow-md ${
                isPeerTurn ? 'bg-[#1D359E] ring-2 ring-[#F5C531]' : 'bg-[#1A2D85]'
              }`}
            >
              {peerName.slice(0, 2).toUpperCase()}
            </div>
            <span className="text-xs font-bold text-white truncate max-w-full">
              {peerName} ({peerScore})
            </span>
            <span
              className={`text-base font-black leading-none ${
                peerMark === 'O' ? 'text-[#2EE61A]' : 'text-[#F51B4D]'
              }`}
            >
              {peerMark}
            </span>
          </div>
          <div className="h-7 flex flex-col items-center justify-center">
            {isPeerTurn && (
              <>
                <span className="text-[10px] font-semibold text-white/80 leading-none truncate max-w-[110px]">
                  {peerName}&apos;s Turn
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[#F5C531] animate-bounce" aria-hidden="true" />
              </>
            )}
          </div>
        </div>
      </div>

      <div className="w-full max-w-[288px] aspect-square rounded-2xl bg-[#1F38A6] p-2.5 shadow-inner grid grid-cols-3 gap-2">
        {board.map((cell, idx) => {
          const isWinningCell = winSet.has(idx);
          const isFading = Boolean(cell?.isOldest && cell.mark === turn);
          const canPlay = isMyTurn && !cell;
          return (
            <button
              key={idx}
              type="button"
              disabled={!canPlay}
              onClick={() => handleCellClick(idx)}
              className={`relative rounded-xl flex items-center justify-center transition-all duration-150 ${
                isWinningCell
                  ? 'bg-[#17287A] ring-2 ring-[#F5C531] scale-[1.03]'
                  : canPlay
                    ? 'bg-[#070E35] hover:bg-[#0D1852] cursor-pointer active:scale-95'
                    : 'bg-[#070E35]'
              }`}
            >
              {cell && <MarkSvg mark={cell.mark} fading={isFading} />}
            </button>
          );
        })}
      </div>

      <div className="w-full flex items-center justify-between gap-2 px-1">
        <span className="text-[11px] font-medium text-white/75">
          {roundResult
            ? roundResult.winner === myMark
              ? 'You Won the Round!'
              : `${peerName} Won!`
            : 'Max 3 marks each — zero draws'}
        </span>
        {roundResult && (
          <button
            type="button"
            onClick={handleRestart}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#F5C531] hover:bg-[#e5b522] text-[#09113B] px-3.5 py-1.5 text-xs font-extrabold shrink-0 shadow"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Rematch</span>
          </button>
        )}
      </div>
    </div>
  );
}
