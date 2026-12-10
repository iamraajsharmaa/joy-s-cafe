import { useEffect, useState } from 'react';
import { ArrowLeft, Bot, Gamepad2, RotateCcw, Trophy, Users } from 'lucide-react';

type PlayerMark = 'X' | 'O';
type CellValue = PlayerMark | null;
type GameMode = 'computer' | 'two-player';

const WIN_LINES: number[][] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

function evaluateBoard(board: CellValue[]): {
  winner: PlayerMark | null;
  line: number[];
  isDraw: boolean;
} {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line, isDraw: false };
    }
  }
  const isDraw = board.every((cell) => cell !== null);
  return { winner: null, line: [], isDraw };
}

function chooseComputerMove(board: CellValue[]): number | null {
  const emptyIndices = board
    .map((v, idx) => (v === null ? idx : -1))
    .filter((idx) => idx !== -1);
  if (emptyIndices.length === 0) return null;

  // 1. Take an immediate winning move for Computer (O)
  for (const idx of emptyIndices) {
    const copy = [...board];
    copy[idx] = 'O';
    if (evaluateBoard(copy).winner === 'O') return idx;
  }

  // 2. Block Player (X) from winning on next move
  for (const idx of emptyIndices) {
    const copy = [...board];
    copy[idx] = 'X';
    if (evaluateBoard(copy).winner === 'X') return idx;
  }

  // 3. Prefer center if open (with slight variety so games stay lively)
  if (board[4] === null && Math.random() < 0.78) {
    return 4;
  }

  // 4. Prefer corners
  const corners = [0, 2, 6, 8].filter((c) => board[c] === null);
  if (corners.length > 0 && Math.random() < 0.8) {
    return corners[Math.floor(Math.random() * corners.length)];
  }

  // 5. Fallback to any open cell
  return emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
}

interface TicTacToeGameProps {
  orderNumber: string;
  orderStatus: string;
  onBackToOrderStatus: () => void;
}

export function TicTacToeGame({
  orderNumber,
  orderStatus,
  onBackToOrderStatus,
}: TicTacToeGameProps) {
  const [mode, setMode] = useState<GameMode>('computer');
  const [board, setBoard] = useState<CellValue[]>(Array(9).fill(null));
  const [currentTurn, setCurrentTurn] = useState<PlayerMark>('X');
  const [scores, setScores] = useState({ X: 0, O: 0, draws: 0 });
  const [computerThinking, setComputerThinking] = useState(false);

  const { winner, line: winningLine, isDraw } = evaluateBoard(board);
  const gameOver = Boolean(winner || isDraw);

  // Trigger computer move when in Player vs Computer mode and it is O's turn
  useEffect(() => {
    if (mode !== 'computer' || currentTurn !== 'O' || gameOver) {
      setComputerThinking(false);
      return;
    }

    setComputerThinking(true);
    const timer = setTimeout(() => {
      const move = chooseComputerMove(board);
      setComputerThinking(false);
      if (move === null) return;

      const nextBoard = [...board];
      nextBoard[move] = 'O';
      setBoard(nextBoard);

      const outcome = evaluateBoard(nextBoard);
      if (outcome.winner === 'O') {
        setScores((prev) => ({ ...prev, O: prev.O + 1 }));
      } else if (outcome.isDraw) {
        setScores((prev) => ({ ...prev, draws: prev.draws + 1 }));
      } else {
        setCurrentTurn('X');
      }
    }, 380);

    return () => clearTimeout(timer);
  }, [board, currentTurn, gameOver, mode]);

  const handleCellClick = (index: number) => {
    if (board[index] !== null || gameOver || computerThinking) return;
    if (mode === 'computer' && currentTurn === 'O') return;

    const nextBoard = [...board];
    nextBoard[index] = currentTurn;
    setBoard(nextBoard);

    const outcome = evaluateBoard(nextBoard);
    if (outcome.winner === 'X') {
      setScores((prev) => ({ ...prev, X: prev.X + 1 }));
    } else if (outcome.winner === 'O') {
      setScores((prev) => ({ ...prev, O: prev.O + 1 }));
    } else if (outcome.isDraw) {
      setScores((prev) => ({ ...prev, draws: prev.draws + 1 }));
    } else {
      setCurrentTurn(currentTurn === 'X' ? 'O' : 'X');
    }
  };

  const handleRestartGame = () => {
    setBoard(Array(9).fill(null));
    setCurrentTurn('X');
    setComputerThinking(false);
  };

  const handleSwitchMode = (nextMode: GameMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    setBoard(Array(9).fill(null));
    setCurrentTurn('X');
    setComputerThinking(false);
    setScores({ X: 0, O: 0, draws: 0 });
  };

  const oLabel = mode === 'computer' ? 'Computer (O)' : 'Player O';
  const xLabel = mode === 'computer' ? 'You (X)' : 'Player X';

  return (
    <div className="bg-white rounded-2xl border border-[#711B2B]/15 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="bg-gradient-to-r from-[#4B101C] to-[#711B2B] text-white px-5 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#C7A36A]/20 border border-[#C7A36A]/45 flex items-center justify-center shrink-0">
            <Gamepad2 className="w-5 h-5 text-[#C7A36A]" />
          </div>
          <div>
            <h3 className="font-display text-lg sm:text-xl font-bold leading-tight">
              Tic Tac Toe Lounge
            </h3>
            <p className="text-xs text-[#FFF5E9]/80">
              Order <span className="font-mono-num font-semibold text-[#C7A36A]">{orderNumber}</span> · Status: {orderStatus}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onBackToOrderStatus}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Order Status
        </button>
      </div>

      {/* Game Body */}
      <div className="p-5 sm:p-6 space-y-5">
        {/* Game Mode Selector */}
        <div className="grid grid-cols-2 gap-2.5 max-w-md mx-auto">
          <button
            type="button"
            onClick={() => handleSwitchMode('computer')}
            className={`inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
              mode === 'computer'
                ? 'bg-[#711B2B] text-white border-[#711B2B]'
                : 'bg-[#FFF5E9]/60 text-[#292323] border-[#711B2B]/20 hover:bg-[#FFF5E9]'
            }`}
          >
            <Bot className="w-4 h-4 shrink-0" />
            Player vs Computer
          </button>
          <button
            type="button"
            onClick={() => handleSwitchMode('two-player')}
            className={`inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
              mode === 'two-player'
                ? 'bg-[#711B2B] text-white border-[#711B2B]'
                : 'bg-[#FFF5E9]/60 text-[#292323] border-[#711B2B]/20 hover:bg-[#FFF5E9]'
            }`}
          >
            <Users className="w-4 h-4 shrink-0" />
            Two Players (X vs O)
          </button>
        </div>

        {/* Scoreboard */}
        <div className="grid grid-cols-3 gap-2.5 max-w-md mx-auto text-center">
          <div className="rounded-xl bg-[#FFF5E9] border border-[#711B2B]/15 py-2.5 px-2">
            <p className="text-[11px] font-semibold text-[#711B2B] truncate">{xLabel}</p>
            <p className="font-mono-num text-2xl font-bold text-[#711B2B]">{scores.X}</p>
          </div>
          <div className="rounded-xl bg-[#FFF5E9]/55 border border-[#292323]/12 py-2.5 px-2">
            <p className="text-[11px] font-semibold text-[#292323]/70">Draws</p>
            <p className="font-mono-num text-2xl font-bold text-[#292323]">{scores.draws}</p>
          </div>
          <div className="rounded-xl bg-[#FFF5E9] border border-[#C7A36A]/45 py-2.5 px-2">
            <p className="text-[11px] font-semibold text-[#4B101C] truncate">{oLabel}</p>
            <p className="font-mono-num text-2xl font-bold text-[#9A6B2F]">{scores.O}</p>
          </div>
        </div>

        {/* Turn / Outcome Banner */}
        <div className="max-w-md mx-auto text-center">
          {winner ? (
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-bold">
              <Trophy className="w-4 h-4 text-emerald-700" />
              {winner === 'X'
                ? mode === 'computer'
                  ? 'You Win! (X)'
                  : 'Player X Wins!'
                : mode === 'computer'
                  ? 'Computer Wins! (O)'
                  : 'Player O Wins!'}
            </div>
          ) : isDraw ? (
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm font-bold">
              It&apos;s a Draw! Well played!
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-xl bg-[#FFF5E9] border border-[#711B2B]/15 text-xs sm:text-sm font-semibold text-[#292323]">
              {computerThinking ? (
                <span>Computer (O) is making a move...</span>
              ) : (
                <>
                  <span>Current Turn:</span>
                  <span
                    className={`font-mono-num font-bold text-base ${
                      currentTurn === 'X' ? 'text-[#711B2B]' : 'text-[#9A6B2F]'
                    }`}
                  >
                    {currentTurn === 'X' ? xLabel : oLabel}
                  </span>
                </>
              )}
            </div>
          )}
        </div>

        {/* 3x3 Interactive Game Board */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3 max-w-[300px] sm:max-w-[330px] mx-auto">
          {board.map((cell, idx) => {
            const isWinningCell = winningLine.includes(idx);
            return (
              <button
                key={idx}
                type="button"
                disabled={cell !== null || gameOver || computerThinking}
                onClick={() => handleCellClick(idx)}
                aria-label={`Board cell ${idx + 1}${cell ? `, occupied by ${cell}` : ''}`}
                className={`aspect-square rounded-xl border-2 text-4xl sm:text-5xl font-display font-bold flex items-center justify-center transition-all cursor-pointer disabled:cursor-default ${
                  isWinningCell
                    ? 'bg-[#711B2B] text-[#C7A36A] border-[#711B2B] scale-[1.03] shadow-md'
                    : cell
                      ? 'bg-[#FFF5E9] border-[#711B2B]/20'
                      : 'bg-[#FFF5E9]/40 border-[#711B2B]/20 hover:bg-[#FFF5E9] hover:border-[#711B2B]/50 active:scale-95'
                }`}
              >
                {cell && (
                  <span
                    className={
                      isWinningCell
                        ? 'text-[#C7A36A]'
                        : cell === 'X'
                          ? 'text-[#711B2B]'
                          : 'text-[#9A6B2F]'
                    }
                  >
                    {cell}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={handleRestartGame}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#711B2B] text-white text-sm font-semibold hover:bg-[#4B101C] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Restart Game
          </button>
          <button
            type="button"
            onClick={() => {
              handleRestartGame();
              setScores({ X: 0, O: 0, draws: 0 });
            }}
            className="px-4 py-2.5 rounded-lg border border-[#711B2B]/20 bg-[#FFF5E9] text-[#711B2B] text-xs sm:text-sm font-semibold hover:bg-[#F5E6D3] transition-colors cursor-pointer"
          >
            Reset Scores
          </button>
        </div>
      </div>
    </div>
  );
}
