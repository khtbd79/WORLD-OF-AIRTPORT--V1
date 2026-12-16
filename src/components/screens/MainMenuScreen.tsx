import React, { useState } from 'react';
import { ChevronDown, Info, Settings } from 'lucide-react';
import woaMenuHeroImg from '../../assets/images/woa_menu_hero_1797400834951.jpg';
import { getWorldAirportDef } from '../../data/airports';
import { getT } from '../../data/i18n';
import { formatCurrency } from '../../engine/prng';
import { GameSettings, GameState, LanguageCode } from '../../types/game';
import { WorldOfAirportsLogo } from '../common/AviationVisuals';
import { PWAInstallButton } from '../common/PWAInstallButton';

interface MainMenuScreenProps {
  savedGame: GameState | null;
  settings: GameSettings;
  onContinue: () => void;
  onStartNew: () => void;
  onHowToPlay: () => void;
  onSettings: () => void;
  onAbout: () => void;
  onChangeLanguage: (lang: LanguageCode) => void;
}

export const MainMenuScreen: React.FC<MainMenuScreenProps> = ({
  savedGame,
  settings,
  onContinue,
  onStartNew,
  onHowToPlay,
  onSettings,
  onAbout,
  onChangeLanguage,
}) => {
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [bgError, setBgError] = useState(false);

  const lang = settings.language;
  const t = getT(lang);
  const activeDef = savedGame ? getWorldAirportDef(savedGame.activeAirportId) : null;

  const langOptions: { code: LanguageCode; label: string }[] = [
    { code: 'bn', label: t.menu.langLabel },
    { code: 'en', label: t.menu.langEnLabel },
  ];

  const activeLang = langOptions.find((l) => l.code === lang) ?? langOptions[0];

  return (
    <div className="relative min-h-screen w-full overflow-x-clip bg-[#14171F] text-white flex flex-col justify-between">
      <div className="absolute inset-0 z-0">
        {!bgError && (
          <img
            src={woaMenuHeroImg}
            alt="World of Airports twilight runway and control tower"
            referrerPolicy="no-referrer"
            onError={() => setBgError(true)}
            className="h-full w-full object-cover brightness-[0.52] contrast-[1.08]"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-[#0E1117]/75 via-[#181B22]/55 to-[#0D1016]/90" />
      </div>

      <header className="relative z-10 flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2">
          <PWAInstallButton language={lang} />
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onSettings}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white/12 backdrop-blur-md border border-white/25 px-3 py-1.5 text-xs font-medium text-white/90 hover:bg-white/20 transition-colors whitespace-nowrap"
          >
            <Settings className="h-3.5 w-3.5 shrink-0" />
            {t.menu.settings}
          </button>
          <button
            type="button"
            onClick={onAbout}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white/12 backdrop-blur-md border border-white/25 px-3 py-1.5 text-xs font-medium text-white/90 hover:bg-white/20 transition-colors whitespace-nowrap"
          >
            <Info className="h-3.5 w-3.5 shrink-0" />
            {t.menu.about}
          </button>
        </div>
      </header>

      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-5 py-6">
        <div className="w-full max-w-md flex flex-col items-center">
          <WorldOfAirportsLogo subtitle={t.brandSub} className="mb-8" />

          <div className="w-full space-y-3.5">
            <button
              type="button"
              disabled={!savedGame}
              onClick={onContinue}
              className={`w-full min-h-[60px] rounded-2xl border backdrop-blur-md px-6 py-3.5 text-center transition-all ${
                savedGame
                  ? 'border-white/40 bg-white/18 hover:bg-white/26 text-white shadow-lg shadow-black/25'
                  : 'cursor-not-allowed border-white/15 bg-white/5 text-white/40'
              }`}
            >
              <div className="text-base sm:text-lg font-semibold tracking-wide">
                {t.menu.continueGame}
              </div>
              {savedGame && activeDef && (
                <div className="mt-1 text-xs font-mono text-[#F7CA44] tabular-nums">
                  {lang === 'bn' ? activeDef.nameBn : activeDef.nameEn} ·{' '}
                  {savedGame.airports.length}/10 {lang === 'bn' ? 'এয়ারপোর্ট' : 'Airports'} ·{' '}
                  {formatCurrency(savedGame.cash)}
                </div>
              )}
            </button>

            <button
              type="button"
              onClick={onStartNew}
              className="w-full min-h-[60px] rounded-2xl border border-[#F7CA44]/70 bg-[#F7CA44] hover:bg-[#EBBF36] px-6 py-3.5 text-center text-base sm:text-lg font-bold tracking-wide text-[#26201C] shadow-lg shadow-black/25 transition-all"
            >
              {t.menu.startNewGame}
            </button>

            <button
              type="button"
              onClick={onHowToPlay}
              className="w-full min-h-[60px] rounded-2xl border border-white/40 bg-white/18 hover:bg-white/26 backdrop-blur-md px-6 py-3.5 text-center text-base sm:text-lg font-semibold tracking-wide text-white shadow-lg shadow-black/25 transition-all"
            >
              {t.menu.howToPlay}
            </button>
          </div>

          <div className="relative w-full mt-7">
            <button
              type="button"
              onClick={() => setLangMenuOpen((v) => !v)}
              className="relative w-full min-h-[54px] flex items-center justify-center rounded-2xl border border-white/35 bg-white/16 hover:bg-white/24 backdrop-blur-md px-5 py-3 text-base font-semibold text-white shadow-lg shadow-black/25 transition-all"
            >
              <span className="text-center">{activeLang.label}</span>
              <ChevronDown
                className={`absolute right-5 h-5 w-5 text-white/80 transition-transform ${
                  langMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {langMenuOpen && (
              <div className="mt-2 w-full rounded-2xl border border-white/30 bg-[#1B1E27]/95 backdrop-blur-xl p-1.5 shadow-2xl space-y-1">
                {langOptions.map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => {
                      onChangeLanguage(opt.code);
                      setLangMenuOpen(false);
                    }}
                    className={`relative w-full min-h-[44px] flex items-center justify-center rounded-xl px-4 py-2 text-sm font-medium transition-colors ${
                      opt.code === lang
                        ? 'bg-[#F7CA44] text-[#26201C] font-bold'
                        : 'text-white/90 hover:bg-white/10'
                    }`}
                  >
                    <span className="text-center">{opt.label}</span>
                    {opt.code === lang && <span className="absolute right-4 text-xs">✓</span>}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>

      <footer className="relative z-10 pb-4 text-center text-xs text-white/60">
        {t.menu.offlineReady}
      </footer>
    </div>
  );
};
