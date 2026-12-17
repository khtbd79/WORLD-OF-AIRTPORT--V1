import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check, Lock, Star } from 'lucide-react';
import { WORLD_AIRPORTS } from '../../data/airports';
import { getT } from '../../data/i18n';
import { formatCurrency } from '../../engine/prng';
import { LanguageCode } from '../../types/game';
import { AirportHubIllustration } from '../common/AviationVisuals';

interface AirportSelectScreenProps {
  language: LanguageCode;
  onBack: () => void;
  onStartWithStarter: (airportId: string) => void;
}

export const AirportSelectScreen: React.FC<AirportSelectScreenProps> = ({
  language,
  onBack,
  onStartWithStarter,
}) => {
  const [index, setIndex] = useState(0);
  const t = getT(language);

  const airport = WORLD_AIRPORTS[index] ?? WORLD_AIRPORTS[0];

  const goPrev = () =>
    setIndex((i) => (i === 0 ? WORLD_AIRPORTS.length - 1 : i - 1));
  const goNext = () =>
    setIndex((i) => (i === WORLD_AIRPORTS.length - 1 ? 0 : i + 1));

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') goPrev();
      else if (e.key === 'ArrowRight') goNext();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const airportTitle = `${language === 'bn' ? airport.nameBn : airport.nameEn} (${airport.iata})`;

  return (
    <div className="min-h-screen bg-[#191C24] text-white flex flex-col justify-between px-4 pt-5 pb-8 sm:px-8 select-none">
      {/* Clean non-overlapping header */}
      <header className="w-full max-w-xl mx-auto flex items-center justify-between gap-2 pt-1 pb-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
          aria-label={t.selector.back}
        >
          <ArrowLeft className="h-5 w-5" />
        </button>

        <h1 className="font-display text-xl sm:text-3xl font-bold text-white text-center">
          {t.selector.title}
        </h1>

        <div className="w-10 shrink-0" aria-hidden="true" />
      </header>

      <main className="flex-1 flex flex-col items-center justify-center w-full max-w-md mx-auto py-3">
        <div className="w-full flex items-center gap-2">
          <button
            type="button"
            onClick={goPrev}
            className="min-h-[52px] min-w-[40px] flex items-center justify-center rounded-2xl text-[#F7CA44] hover:bg-white/10 active:scale-95 transition-all shrink-0"
            aria-label="Previous airport"
          >
            <svg viewBox="0 0 28 32" className="w-6 h-7 fill-current" aria-hidden="true">
              <path d="M23.5 3.1C25.5 1.9 28 3.3 28 5.6V26.4C28 28.7 25.5 30.1 23.5 28.9L5.5 18.5C3.5 17.3 3.5 14.7 5.5 13.5L23.5 3.1Z" />
            </svg>
          </button>

          {/* Warm gradient card IS the background for the transparent 3D diorama */}
          <div className="flex-1 min-w-0 rounded-[28px] bg-gradient-to-b from-[#FDF2E2] to-[#F7EEBE] p-5 sm:p-6 text-center text-[#26201C] shadow-2xl flex flex-col items-center">
            <h2 className="font-display text-2xl sm:text-[26px] font-extrabold text-[#26201C] leading-tight">
              {airportTitle}
            </h2>

            <div className="mt-2 flex flex-col items-center gap-1.5">
              <div className="inline-flex items-center justify-center gap-1.5 text-sm font-bold text-[#5E544C]">
                <Star className="h-4 w-4 fill-[#F59E0B] text-[#D97706]" />
                <span>{t.starShort[1]}</span>
              </div>

              <div className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#EFE0CF]/90 px-3 py-1 font-mono text-xs font-bold text-[#4A423C] whitespace-nowrap">
                <span>
                  {language === 'bn'
                    ? `${airport.runwaysCount} রানওয়ে`
                    : `${airport.runwaysCount} RWY`}
                </span>
                <span className="text-[#8C7B6B]">·</span>
                <span>
                  {language === 'bn'
                    ? `${airport.maxGates} গেট`
                    : `${airport.maxGates} Gates`}
                </span>
              </div>
            </div>

            <div className="my-2 flex justify-center">
              <AirportHubIllustration
                iata={airport.iata}
                accentColor={airport.accentColor}
                unlocked
                className="w-full max-w-[280px] h-44 sm:h-48"
              />
            </div>

            {airport.isFreeStarter ? (
              <div className="mt-1 flex justify-center">
                <Check className="h-8 w-8 stroke-[2.8] text-[#169C5E]" />
              </div>
            ) : (
              <div className="mt-1 space-y-1.5">
                <div className="font-mono text-2xl font-extrabold text-[#26201C] tabular-nums">
                  {formatCurrency(airport.unlockPrice)}
                </div>
                <div className="flex justify-center">
                  <Lock className="h-5 w-5 text-[#991B1B]/80" />
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={goNext}
            className="min-h-[52px] min-w-[40px] flex items-center justify-center rounded-2xl text-[#F7CA44] hover:bg-white/10 active:scale-95 transition-all shrink-0"
            aria-label="Next airport"
          >
            <svg viewBox="0 0 28 32" className="w-6 h-7 fill-current" aria-hidden="true">
              <path d="M4.5 3.1C2.5 1.9 0 3.3 0 5.6V26.4C0 28.7 2.5 30.1 4.5 28.9L22.5 18.5C24.5 17.3 24.5 14.7 22.5 13.5L4.5 3.1Z" />
            </svg>
          </button>
        </div>
      </main>

      <footer className="w-full max-w-md mx-auto pt-2 text-center">
        {airport.isFreeStarter ? (
          <button
            type="button"
            onClick={() => onStartWithStarter(airport.id)}
            className="w-full min-h-[56px] rounded-2xl bg-[#F7CA44] hover:bg-[#EBBF36] active:scale-[0.99] px-6 py-3.5 text-base sm:text-lg font-extrabold text-[#26201C] shadow-lg transition-all"
          >
            {t.selector.playFreeBtn}
          </button>
        ) : (
          <button
            type="button"
            disabled
            className="w-full min-h-[56px] inline-flex items-center justify-center gap-2 rounded-2xl bg-white/12 text-white/45 border border-white/15 px-6 py-3.5 text-base sm:text-lg font-bold cursor-not-allowed"
          >
            <Lock className="h-4 w-4" />
            <span>{t.selector.unlockBtn}</span>
          </button>
        )}
      </footer>
    </div>
  );
};
