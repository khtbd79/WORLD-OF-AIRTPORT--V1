import React, { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Building2,
  CloudSun,
  Globe2,
  Home,
  Menu,
  Plane,
  Settings,
  Star,
  TowerControl,
  X,
} from 'lucide-react';
import woaDirectorImg from '../../assets/images/woa_director_portrait_1797400835271.jpg';
import { getWorldAirportDef, WORLD_AIRPORTS } from '../../data/airports';
import { getT } from '../../data/i18n';
import { computeAirportEconomics } from '../../engine/finance';
import { formatCompactCurrency, formatCurrency } from '../../engine/prng';
import { GameState, LanguageCode, NavSection } from '../../types/game';
import { WorldOfAirportsLogo } from '../common/AviationVisuals';

interface GameShellProps {
  game: GameState;
  language: LanguageCode;
  activeTab: NavSection;
  toast: { text: string; tone: 'success' | 'error' | 'info' } | null;
  onSelectTab: (tab: NavSection) => void;
  onNextShift: () => void;
  onOpenSettings: () => void;
  onBackToMenu: () => void;
  children: React.ReactNode;
}

export const GameShell: React.FC<GameShellProps> = ({
  game,
  language,
  activeTab,
  toast,
  onSelectTab,
  onNextShift,
  onOpenSettings,
  onBackToMenu,
  children,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [avatarErr, setAvatarErr] = useState(false);

  const t = getT(language);
  const econ = computeAirportEconomics(game);
  const activeAp =
    game.airports.find((a) => a.id === game.activeAirportId) ?? game.airports[0];
  const activeDef = getWorldAirportDef(activeAp.id);
  const airportLevel = Math.max(1, 1 + Math.floor(activeAp.flightsHandledTotal / 4));

  const navItems: {
    id: NavSection;
    label: string;
    icon: React.FC<{ className?: string }>;
  }[] = [
    { id: 'tower', label: t.nav.tower, icon: TowerControl },
    { id: 'airports', label: t.nav.airports, icon: Globe2 },
    { id: 'fleet', label: t.nav.fleet, icon: Plane },
    { id: 'facilities', label: t.nav.facilities, icon: Building2 },
    { id: 'reports', label: t.nav.reports, icon: BarChart3 },
  ];

  const handleNav = (id: NavSection) => {
    onSelectTab(id);
    setDrawerOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#151B24] text-white flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:justify-between bg-[#10151D] border-r border-white/10 p-4 shrink-0">
        <div className="space-y-6">
          <div className="px-2 pt-1">
            <WorldOfAirportsLogo compact />
          </div>

          {/* WoA-inspired Active Airport & Level Card */}
          <div className="rounded-2xl bg-[#1C2430] border border-white/10 p-3 flex items-center gap-3">
            <div className="h-11 w-11 rounded-xl overflow-hidden bg-[#2A3040] shrink-0 flex items-center justify-center">
              {!avatarErr ? (
                <img
                  src={woaDirectorImg}
                  alt="Airport Director"
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarErr(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <TowerControl className="h-5 w-5 text-[#F7CA44]" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-xs font-extrabold text-white">
                  {activeAp.iata}
                </span>
                <span className="inline-flex items-center gap-0.5">
                  {Array.from({ length: activeAp.starTier }).map((_, i) => (
                    <Star key={i} className="h-3 w-3 fill-[#F7CA44] text-[#F7CA44]" />
                  ))}
                </span>
                <span className="font-mono text-[10px] font-bold text-[#34D399]">
                  Lv {airportLevel}
                </span>
              </div>
              <div className="text-xs font-bold text-white/90 truncate">
                {language === 'bn' ? activeDef.nameBn : activeDef.nameEn}
              </div>
              <div className="text-[11px] text-white/60">
                {t.starShort[activeAp.starTier]}
              </div>
            </div>
          </div>

          <nav className="space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`w-full min-h-[46px] flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                    active
                      ? 'bg-[#F7CA44] text-[#26201C] font-bold shadow-sm'
                      : 'text-white/80 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  <Icon className="h-4.5 w-4.5 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2 border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={onOpenSettings}
            className="w-full min-h-[44px] flex items-center gap-3 rounded-2xl px-3.5 py-2 text-xs font-semibold text-white/75 hover:bg-white/8 hover:text-white transition-colors"
          >
            <Settings className="h-4 w-4 shrink-0" />
            <span>{t.nav.settings}</span>
          </button>
          <button
            type="button"
            onClick={onBackToMenu}
            className="w-full min-h-[44px] flex items-center gap-3 rounded-2xl px-3.5 py-2 text-xs font-semibold text-white/75 hover:bg-white/8 hover:text-white transition-colors"
          >
            <Home className="h-4 w-4 shrink-0" />
            <span>{t.nav.mainMenu}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw] bg-[#10151D] p-5 flex flex-col justify-between">
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <WorldOfAirportsLogo compact />
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-white"
                  aria-label="Close navigation"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="space-y-1.5">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNav(item.id)}
                      className={`w-full min-h-[46px] flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-semibold ${
                        active
                          ? 'bg-[#F7CA44] text-[#26201C] font-bold'
                          : 'text-white/80 hover:bg-white/8'
                      }`}
                    >
                      <Icon className="h-4.5 w-4.5" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
            <div className="space-y-2 border-t border-white/10 pt-4">
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  onOpenSettings();
                }}
                className="w-full min-h-[44px] flex items-center gap-3 rounded-2xl px-3.5 py-2 text-xs font-semibold text-white/80 hover:bg-white/8"
              >
                <Settings className="h-4 w-4" />
                <span>{t.nav.settings}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  onBackToMenu();
                }}
                className="w-full min-h-[44px] flex items-center gap-3 rounded-2xl px-3.5 py-2 text-xs font-semibold text-white/80 hover:bg-white/8"
              >
                <Home className="h-4 w-4" />
                <span>{t.nav.mainMenu}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* WoA-inspired Tactical Top HUD */}
        <header className="sticky top-0 z-30 bg-[#1A212C]/95 backdrop-blur-md border-b border-white/10 px-4 py-2.5 sm:px-6">
          <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2.5">
            {/* Left: Menu + Active Airport Status Pill */}
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#242D3B] text-white"
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </button>

              <div className="flex items-center gap-2.5 rounded-2xl bg-[#232C3A] border border-white/10 px-3 py-1.5">
                <div>
                  <div className="flex items-center gap-1.5 font-mono text-xs sm:text-sm font-extrabold text-white">
                    <span>{activeAp.iata}</span>
                    <span className="inline-flex items-center gap-0.5">
                      {Array.from({ length: activeAp.starTier }).map((_, i) => (
                        <Star
                          key={i}
                          className="h-3 w-3 fill-[#F7CA44] text-[#F7CA44]"
                        />
                      ))}
                    </span>
                  </div>
                  <div className="text-[10px] font-mono text-white/65">
                    Lv {airportLevel} · {t.starShort[activeAp.starTier]}
                  </div>
                </div>
                <div className="hidden sm:flex items-center gap-1 border-l border-white/15 pl-2.5 text-xs font-mono text-sky-300">
                  <CloudSun className="h-3.5 w-3.5" />
                  <span>28°C</span>
                </div>
              </div>
            </div>

            {/* Center: WoA-inspired Resource Pills */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="rounded-xl bg-[#232C3A] border border-white/10 px-3 py-1.5 flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#34D399]" />
                <div>
                  <div className="text-[10px] text-white/60 leading-none">{t.hud.cash}</div>
                  <div className="font-mono text-xs sm:text-sm font-extrabold text-[#34D399] tabular-nums">
                    {formatCurrency(econ.cash)}
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-[#232C3A] border border-white/10 px-3 py-1.5 flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#F7CA44]" />
                <div>
                  <div className="text-[10px] text-white/60 leading-none">
                    {t.hud.shiftIncome}
                  </div>
                  <div
                    className={`font-mono text-xs sm:text-sm font-extrabold tabular-nums ${
                      econ.estimatedNetPerShift >= 0 ? 'text-[#F7CA44]' : 'text-[#F87171]'
                    }`}
                  >
                    {econ.estimatedNetPerShift >= 0 ? '+' : ''}
                    {formatCompactCurrency(econ.estimatedNetPerShift)}
                  </div>
                </div>
              </div>

              <div className="hidden sm:flex rounded-xl bg-[#232C3A] border border-white/10 px-3 py-1.5 items-center gap-2">
                <div>
                  <div className="text-[10px] text-white/60 leading-none">
                    {t.hud.airportsOwned}
                  </div>
                  <div className="font-mono text-xs sm:text-sm font-extrabold text-white tabular-nums">
                    {econ.airportsCount}/{WORLD_AIRPORTS.length}
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Next Shift Action */}
            <button
              type="button"
              onClick={onNextShift}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-2xl bg-[#169C5E] hover:bg-[#138550] px-3.5 py-2 text-xs sm:text-sm font-bold text-white shadow-sm transition-colors"
            >
              <span className="font-mono">
                {t.hud.shiftLabel} {game.currentShift}
              </span>
              <span>·</span>
              <span>{t.hud.nextShift}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Feedback Toast */}
        {toast && (
          <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 pt-3">
            <div
              className={`rounded-2xl px-4 py-2.5 text-xs sm:text-sm font-bold shadow-md ${
                toast.tone === 'success'
                  ? 'bg-[#DCFCE7] text-[#166534]'
                  : toast.tone === 'error'
                    ? 'bg-[#FEE2E2] text-[#991B1B]'
                    : 'bg-[#FEF3C7] text-[#92400E]'
              }`}
            >
              {toast.text}
            </div>
          </div>
        )}

        {/* Active View */}
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-5 sm:px-6 pb-24 lg:pb-8">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Dock (WoA-inspired dark floating bar) */}
      <nav className="fixed bottom-0 inset-x-0 z-40 lg:hidden bg-[#10151D]/95 backdrop-blur-md border-t border-white/10 grid grid-cols-5 px-1 py-1.5">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[10px] font-bold transition-colors ${
                active ? 'text-[#F7CA44]' : 'text-white/65'
              }`}
            >
              <Icon className="h-4.5 w-4.5" />
              <span className="truncate max-w-full px-1">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
