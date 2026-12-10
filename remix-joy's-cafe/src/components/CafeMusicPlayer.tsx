import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Music,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';

interface CafeTrack {
  id: string;
  title: string;
  subtitle: string;
  mood: string;
  src: string;
}

const CAFE_PLAYLIST: CafeTrack[] = [
  {
    id: 'morning-espresso',
    title: 'Morning Espresso Lo-Fi',
    subtitle: 'Warm Rhodes & Soft Cafe Groove',
    mood: 'Chill Lo-Fi',
    src: '/music/morning-espresso-lofi.wav',
  },
  {
    id: 'sunlit-courtyard',
    title: 'Sunlit Courtyard Acoustic',
    subtitle: 'Gentle Plucked Melody & Chimes',
    mood: 'Acoustic',
    src: '/music/sunlit-courtyard-acoustic.wav',
  },
  {
    id: 'velvet-chai',
    title: 'Velvet Chai & Rain',
    subtitle: 'Mellow Warm Lounge Harmonies',
    mood: 'Relaxing',
    src: '/music/velvet-chai-rain.wav',
  },
  {
    id: 'golden-hour',
    title: 'Golden Hour Filter Coffee',
    subtitle: 'Smooth Evening Cafe Keys',
    mood: 'Cafe Jazz',
    src: '/music/golden-hour-filter-coffee.wav',
  },
];

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

interface CafeMusicPlayerProps {
  orderNumber: string;
  orderStatus: string;
  onBackToOrderStatus: () => void;
}

export function CafeMusicPlayer({
  orderNumber,
  orderStatus,
  onBackToOrderStatus,
}: CafeMusicPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [trackIdx, setTrackIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.75);
  const [isMuted, setIsMuted] = useState(false);

  const currentTrack = CAFE_PLAYLIST[trackIdx];

  // Sync volume & mute without ever triggering autoplay
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = isMuted ? 0 : volume;
  }, [volume, isMuted]);

  // Pause audio cleanly if component unmounts
  useEffect(() => {
    const audio = audioRef.current;
    return () => {
      if (audio) {
        audio.pause();
      }
    };
  }, []);

  const playAudio = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    try {
      await audio.play();
      setIsPlaying(true);
    } catch {
      setIsPlaying(false);
    }
  };

  const pauseAudio = () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    setIsPlaying(false);
  };

  const togglePlayPause = () => {
    if (isPlaying) {
      pauseAudio();
    } else {
      void playAudio();
    }
  };

  const switchTrack = (nextIdx: number, shouldPlayIfActive: boolean) => {
    const normalized = (nextIdx + CAFE_PLAYLIST.length) % CAFE_PLAYLIST.length;
    setTrackIdx(normalized);
    setCurrentTime(0);
    setDuration(0);

    const audio = audioRef.current;
    if (!audio) return;
    audio.src = CAFE_PLAYLIST[normalized].src;
    audio.load();

    if (shouldPlayIfActive) {
      void playAudio();
    } else {
      setIsPlaying(false);
    }
  };

  const handlePrevious = () => {
    switchTrack(trackIdx - 1, isPlaying);
  };

  const handleNext = () => {
    switchTrack(trackIdx + 1, isPlaying);
  };

  const handleSelectTrack = (idx: number) => {
    if (idx === trackIdx) {
      togglePlayPause();
      return;
    }
    switchTrack(idx, true);
  };

  const handleSeek = (nextSec: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = nextSec;
    setCurrentTime(nextSec);
  };

  return (
    <div className="bg-white rounded-2xl border border-[#711B2B]/15 shadow-sm overflow-hidden">
      {/* Hidden native audio element — strictly no autoPlay attribute */}
      <audio
        ref={audioRef}
        src={currentTrack.src}
        preload="metadata"
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onEnded={() => switchTrack(trackIdx + 1, true)}
        onPause={() => setIsPlaying(false)}
        onPlay={() => setIsPlaying(true)}
      />

      {/* Top Header */}
      <div className="bg-gradient-to-r from-[#4B101C] to-[#711B2B] text-white px-5 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#C7A36A]/20 border border-[#C7A36A]/45 flex items-center justify-center shrink-0">
            <Music className="w-5 h-5 text-[#C7A36A]" />
          </div>
          <div>
            <h3 className="font-display text-lg sm:text-xl font-bold leading-tight">
              JOY&apos;S CAFE Lounge Radio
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

      {/* Player Body */}
      <div className="p-5 sm:p-6 space-y-6">
        {/* Now Playing Display */}
        <div className="rounded-xl bg-[#FFF5E9] border border-[#711B2B]/12 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#711B2B]">
              {isPlaying ? 'Now Playing' : 'Ready to Play · Press Play to Start'}
            </p>
            <h4 className="font-display text-2xl font-bold text-[#292323]">
              {currentTrack.title}
            </h4>
            <p className="text-xs sm:text-sm text-[#292323]/70">
              {currentTrack.subtitle} · <span className="text-[#711B2B] font-medium">{currentTrack.mood}</span>
            </p>
          </div>

          <div className="flex items-center gap-1.5 self-start sm:self-center">
            {[16, 26, 20, 30, 18].map((h, i) => (
              <span
                key={i}
                style={{ height: isPlaying ? `${h}px` : '8px' }}
                className={`w-1.5 rounded-full transition-all duration-300 ${
                  isPlaying ? 'bg-[#711B2B] animate-pulse' : 'bg-[#711B2B]/30'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Progress Bar */}
        <div className="space-y-1.5">
          <input
            type="range"
            min={0}
            max={duration || 100}
            step={0.1}
            value={Math.min(currentTime, duration || 100)}
            onChange={(e) => handleSeek(Number(e.target.value))}
            aria-label="Track progress"
            className="w-full accent-[#711B2B] cursor-pointer h-2 rounded-lg"
          />
          <div className="flex justify-between text-xs font-mono-num text-[#292323]/65">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        {/* Transport & Volume Controls */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handlePrevious}
              aria-label="Previous track"
              className="w-11 h-11 rounded-full border border-[#711B2B]/25 bg-[#FFF5E9] text-[#711B2B] hover:bg-[#F5E6D3] flex items-center justify-center transition-colors cursor-pointer"
            >
              <SkipBack className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={togglePlayPause}
              aria-label={isPlaying ? 'Pause music' : 'Play music'}
              className="w-14 h-14 rounded-full bg-[#711B2B] hover:bg-[#4B101C] text-white shadow-md flex items-center justify-center transition-transform active:scale-95 cursor-pointer"
            >
              {isPlaying ? (
                <Pause className="w-6 h-6" />
              ) : (
                <Play className="w-6 h-6 ml-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={handleNext}
              aria-label="Next track"
              className="w-11 h-11 rounded-full border border-[#711B2B]/25 bg-[#FFF5E9] text-[#711B2B] hover:bg-[#F5E6D3] flex items-center justify-center transition-colors cursor-pointer"
            >
              <SkipForward className="w-5 h-5" />
            </button>
          </div>

          {/* Volume Slider */}
          <div className="flex items-center gap-2.5 w-full sm:w-48 bg-[#FFF5E9]/70 px-3.5 py-2 rounded-xl border border-[#711B2B]/12">
            <button
              type="button"
              onClick={() => setIsMuted((m) => !m)}
              aria-label={isMuted ? 'Unmute' : 'Mute'}
              className="text-[#711B2B] hover:text-[#4B101C] cursor-pointer"
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={isMuted ? 0 : volume}
              onChange={(e) => {
                const v = Number(e.target.value);
                setVolume(v);
                if (v > 0 && isMuted) setIsMuted(false);
              }}
              aria-label="Volume control"
              className="w-full accent-[#711B2B] cursor-pointer"
            />
          </div>
        </div>

        {/* Track Playlist */}
        <div className="space-y-2 pt-2 border-t border-[#292323]/10">
          <p className="text-xs font-semibold text-[#292323]/70">
            Cafe Soundtrack Collection (Royalty-Free)
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {CAFE_PLAYLIST.map((track, idx) => {
              const active = idx === trackIdx;
              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => handleSelectTrack(idx)}
                  className={`text-left px-3.5 py-3 rounded-xl border transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                    active
                      ? 'bg-[#711B2B] text-white border-[#711B2B]'
                      : 'bg-[#FFF5E9]/45 text-[#292323] border-[#711B2B]/15 hover:bg-[#FFF5E9]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{track.title}</p>
                    <p
                      className={`text-[11px] truncate ${
                        active ? 'text-[#FFF5E9]/80' : 'text-[#292323]/60'
                      }`}
                    >
                      {track.subtitle}
                    </p>
                  </div>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded shrink-0 ${
                      active
                        ? 'bg-[#C7A36A] text-[#292323]'
                        : 'bg-white text-[#711B2B] border border-[#711B2B]/15'
                    }`}
                  >
                    {active && isPlaying ? 'Playing' : track.mood}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
