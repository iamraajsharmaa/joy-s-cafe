import { useEffect, useRef, useState } from 'react';
import { Gamepad2, Music, Sparkles } from 'lucide-react';
import { CafeMusicPlayer } from './CafeMusicPlayer';
import { TicTacToeGame } from './TicTacToeGame';

export type EntertainmentActivity = 'music' | 'game' | null;

interface PostOrderEntertainmentProps {
  orderNumber: string;
  orderStatus: string;
  initialActivity?: EntertainmentActivity;
  onBackToOrderStatus: () => void;
}

export function PostOrderEntertainment({
  orderNumber,
  orderStatus,
  initialActivity = null,
  onBackToOrderStatus,
}: PostOrderEntertainmentProps) {
  const [activeTool, setActiveTool] = useState<EntertainmentActivity>(initialActivity);
  const toolAnchorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialActivity) {
      setActiveTool(initialActivity);
    }
  }, [initialActivity]);

  const openActivity = (next: 'music' | 'game') => {
    setActiveTool(next);
    setTimeout(() => {
      toolAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleBack = () => {
    setActiveTool(null);
    onBackToOrderStatus();
  };

  return (
    <section className="space-y-6 pt-2" aria-label="Post-Order Entertainment">
      {/* Section Heading */}
      <div className="text-center space-y-1.5">
        <p className="text-xs font-semibold text-[#711B2B] inline-flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-[#C7A36A]" />
          Complimentary Cafe Entertainment
        </p>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#292323]">
          While You Wait, Enjoy Your Time! ❤️
        </h2>
        <p className="text-xs sm:text-sm text-[#292323]/70 max-w-lg mx-auto">
          Relax with soothing cafe melodies or challenge a friend to Tic Tac Toe while our kitchen
          prepares your freshly made order.
        </p>
      </div>

      {/* Two Interactive Entertainment Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Card 1: LISTEN TO MUSIC */}
        <div
          className={`rounded-2xl border p-6 flex flex-col justify-between gap-5 transition-all ${
            activeTool === 'music'
              ? 'bg-[#4B101C] text-white border-[#C7A36A] shadow-lg'
              : 'bg-white text-[#292323] border-[#711B2B]/15 hover:border-[#711B2B]/40 shadow-xs'
          }`}
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div
                className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                  activeTool === 'music'
                    ? 'bg-[#C7A36A]/20 text-[#C7A36A]'
                    : 'bg-[#FFF5E9] text-[#711B2B] border border-[#711B2B]/15'
                }`}
              >
                <Music className="w-6 h-6" />
              </div>
              <span
                className={`text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded ${
                  activeTool === 'music'
                    ? 'bg-[#C7A36A] text-[#292323]'
                    : 'bg-[#FFF5E9] text-[#711B2B]'
                }`}
              >
                Free Cafe Radio
              </span>
            </div>

            <div>
              <h3 className="font-display text-xl sm:text-2xl font-bold">
                🎵 LISTEN TO MUSIC
              </h3>
              <p
                className={`text-xs sm:text-sm mt-1.5 leading-relaxed ${
                  activeTool === 'music' ? 'text-[#FFF5E9]/85' : 'text-[#292323]/70'
                }`}
              >
                Unwind with our curated collection of royalty-free lo-fi, acoustic, and evening
                cafe tracks with full play, pause, skip, volume, and progress controls.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => openActivity('music')}
            className={`w-full py-3 px-4 rounded-xl text-sm font-bold transition-colors cursor-pointer ${
              activeTool === 'music'
                ? 'bg-[#C7A36A] text-[#292323] hover:bg-[#D4B47E]'
                : 'bg-[#711B2B] text-white hover:bg-[#4B101C]'
            }`}
          >
            {activeTool === 'music' ? 'Music Player Open Below' : 'Listen to Music'}
          </button>
        </div>

        {/* Card 2: PLAY TIC TAC TOE */}
        <div
          className={`rounded-2xl border p-6 flex flex-col justify-between gap-5 transition-all ${
            activeTool === 'game'
              ? 'bg-[#4B101C] text-white border-[#C7A36A] shadow-lg'
              : 'bg-white text-[#292323] border-[#711B2B]/15 hover:border-[#711B2B]/40 shadow-xs'
          }`}
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div
                className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                  activeTool === 'game'
                    ? 'bg-[#C7A36A]/20 text-[#C7A36A]'
                    : 'bg-[#FFF5E9] text-[#711B2B] border border-[#711B2B]/15'
                }`}
              >
                <Gamepad2 className="w-6 h-6" />
              </div>
              <span
                className={`text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded ${
                  activeTool === 'game'
                    ? 'bg-[#C7A36A] text-[#292323]'
                    : 'bg-[#FFF5E9] text-[#711B2B]'
                }`}
              >
                1P &amp; 2P Modes
              </span>
            </div>

            <div>
              <h3 className="font-display text-xl sm:text-2xl font-bold">
                🎮 PLAY TIC TAC TOE
              </h3>
              <p
                className={`text-xs sm:text-sm mt-1.5 leading-relaxed ${
                  activeTool === 'game' ? 'text-[#FFF5E9]/85' : 'text-[#292323]/70'
                }`}
              >
                Challenge the cafe computer or play head-to-head (X vs O) with your dining partner
                with live turn tracking, win detection, and score counter.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => openActivity('game')}
            className={`w-full py-3 px-4 rounded-xl text-sm font-bold transition-colors cursor-pointer ${
              activeTool === 'game'
                ? 'bg-[#C7A36A] text-[#292323] hover:bg-[#D4B47E]'
                : 'bg-[#711B2B] text-white hover:bg-[#4B101C]'
            }`}
          >
            {activeTool === 'game' ? 'Tic Tac Toe Open Below' : 'Play Tic Tac Toe'}
          </button>
        </div>
      </div>

      {/* Active Interactive Player / Game Panel */}
      <div ref={toolAnchorRef} className="scroll-mt-24">
        {activeTool === 'music' && (
          <CafeMusicPlayer
            orderNumber={orderNumber}
            orderStatus={orderStatus}
            onBackToOrderStatus={handleBack}
          />
        )}
        {activeTool === 'game' && (
          <TicTacToeGame
            orderNumber={orderNumber}
            orderStatus={orderStatus}
            onBackToOrderStatus={handleBack}
          />
        )}
      </div>
    </section>
  );
}
