import React, { useState } from 'react';
import {
  BarChart3,
  Building2,
  Globe2,
  Home,
  Menu,
  Plane,
  Settings,
  Star,
  TowerControl,
  Wrench,
  X,
} from 'lucide-react';
import woaDirectorImg from '../../assets/images/opt_director_portrait.webp';
import { getWorldAirportDef, WORLD_AIRPORTS } from '../../data/airports';
import { getT } from '../../data/i18n';
import { computeAirportEconomics, getAirportLevelInfo } from '../../engine/finance';
import { formatBalance } from '../../engine/prng';
import { GameState, LanguageCode, NavSection } from '../../types/game';
import { NavDockIcon, WorldOfAirportsLogo } from '../common/AviationVisuals';

interface GameShellProps {
  game: GameState;
  language: LanguageCode;
  activeTab: NavSection;
  toast: { text: string; tone: 'success' | 'error' | 'info' } | null;
  onSelectTab: (tab: NavSection) => void;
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
  const levelInfo = getAirportLevelInfo(activeAp);

  const navItems: {
    id: NavSection;
    label: string;
    icon: React.FC<{ className?: string }>;
  }[] = [
    { id: 'tower', label: t.nav.tower, icon: TowerControl },
    { id: 'ground_ops', label: t.nav.groundOps, icon: Wrench },
    { id: 'airports', label: t.nav.airports, icon: Globe2 },
    { id: 'fleet', label: t.nav.fleet, icon: Plane },
    { id: 'facilities', label: t.nav.facilities, icon: Building2 },
    { id: 'reports', label: t.nav.reports, icon: BarChart3 },
  ];

  const bottomNavItems = navItems.filter((item) => item.id !== 'airports');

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

          <div className="rounded-2xl bg-[#1C2430] border border-white/10 p-3.5 flex items-center gap-3">
            <div className="h-12 w-12 rounded-xl overflow-hidden bg-[#2A3040] shrink-0 flex items-center justify-center">
              {!avatarErr ? (
                <img
                  src={woaDirectorImg}
                  alt="Airport Director"
                  loading="eager"
                  decoding="sync"
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarErr(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <TowerControl className="h-5 w-5 text-[#F7CA44]" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm font-extrabold text-white">
                  {activeAp.iata}
                </span>
                <span className="font-mono text-xs font-bold text-white/85">
                  Level {levelInfo.level}
                </span>
              </div>
              <div className="mt-1 flex items-center gap-1">
                {[1, 2, 3].map((starNum) => (
                  <Star
                    key={starNum}
                    className={`h-3.5 w-3.5 ${
                      starNum <= activeAp.starTier
                        ? 'fill-[#F7CA44] text-[#F7CA44]'
                        : 'text-white/25'
                    }`}
                  />
                ))}
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  style={{ width: `${levelInfo.starProgressPct}%` }}
                  className="h-full rounded-full bg-[#F7CA44] transition-all duration-300"
                />
              </div>
              <div className="mt-1 text-xs font-semibold text-white/80 truncate">
                {language === 'bn' ? activeDef.nameBn : activeDef.nameEn}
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
                  className={`w-full min-h-[46px] flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-bold transition-colors ${
                    active
                      ? 'bg-[#F7CA44] text-[#26201C] shadow-sm'
                      : 'text-white/85 hover:bg-white/8 hover:text-white'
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
            className="w-full min-h-[44px] flex items-center gap-3 rounded-2xl px-3.5 py-2 text-sm font-semibold text-white/80 hover:bg-white/8 hover:text-white transition-colors"
          >
            <Settings className="h-4 w-4 shrink-0" />
            <span>{t.nav.settings}</span>
          </button>
          <button
            type="button"
            onClick={onBackToMenu}
            className="w-full min-h-[44px] flex items-center gap-3 rounded-2xl px-3.5 py-2 text-sm font-semibold text-white/80 hover:bg-white/8 hover:text-white transition-colors"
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
                      className={`w-full min-h-[46px] flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-bold ${
                        active
                          ? 'bg-[#F7CA44] text-[#26201C]'
                          : 'text-white/85 hover:bg-white/8'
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
                className="w-full min-h-[44px] flex items-center gap-3 rounded-2xl px-3.5 py-2 text-sm font-semibold text-white/85 hover:bg-white/8"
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
                className="w-full min-h-[44px] flex items-center gap-3 rounded-2xl px-3.5 py-2 text-sm font-semibold text-white/85 hover:bg-white/8"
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
        {/* Clean Tactical Top HUD matching reference layout */}
        <header className="sticky top-0 z-30 bg-[#1A212C]/95 backdrop-blur-md border-b border-white/10 px-3.5 py-2.5 sm:px-6">
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-2.5">
            {/* Left: Menu + equal-height & equal-line DAC Level & Balance */}
            <div className="flex items-stretch gap-2.5 flex-1 sm:flex-initial min-w-0">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="lg:hidden inline-flex h-[52px] w-[52px] items-center justify-center rounded-2xl bg-[#232C3A] border border-white/10 text-white shrink-0"
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </button>

              <div className="grid grid-cols-2 sm:flex items-stretch gap-2.5 flex-1 sm:flex-initial min-w-0">
                {/* DAC Level + Stars + XP Fill Bar */}
                <div className="h-[52px] rounded-2xl bg-[#232C3A] border border-white/10 px-3.5 flex flex-col justify-center">
                  <div className="flex items-center gap-1.5 leading-none whitespace-nowrap">
                    <span className="font-mono text-sm sm:text-base font-extrabold text-white">
                      {activeAp.iata}
                    </span>
                    <span className="font-mono text-xs sm:text-sm font-bold text-white/85">
                      Level {levelInfo.level}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <div className="flex items-center gap-0.5 shrink-0">
                      {[1, 2, 3].map((starNum) => (
                        <Star
                          key={starNum}
                          className={`h-3.5 w-3.5 shrink-0 ${
                            starNum <= activeAp.starTier
                              ? 'fill-[#F7CA44] text-[#F7CA44]'
                              : 'text-white/25'
                          }`}
                        />
                      ))}
                    </div>
                    <div
                      title={`${levelInfo.xpIntoLevel}/${levelInfo.xpForNextLevel} XP`}
                      className="h-1.5 flex-1 min-w-[28px] overflow-hidden rounded-full bg-white/15"
                    >
                      <div
                        style={{ width: `${levelInfo.starProgressPct}%` }}
                        className="h-full rounded-full bg-[#F7CA44] transition-all duration-300"
                      />
                    </div>
                  </div>
                </div>

                {/* Balance Pill — exact same height & alignment as DAC Level */}
                <div className="h-[52px] rounded-2xl bg-[#232C3A] border border-white/10 px-3.5 flex flex-col justify-center">
                  <div className="flex items-center gap-1.5 leading-none whitespace-nowrap">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#34D399] shrink-0" />
                    <span className="text-xs sm:text-sm font-bold text-white/85">
                      {t.hud.cash}
                    </span>
                  </div>
                  <div className="mt-1.5 font-mono text-sm sm:text-base font-extrabold text-[#34D399] tabular-nums leading-none whitespace-nowrap">
                    {formatBalance(econ.cash)}
                  </div>
                </div>
              </div>
            </div>

            {/* Desktop only: Owned Airports summary badge */}
            <div className="hidden md:flex h-[52px] rounded-2xl bg-[#232C3A] border border-white/10 px-4 items-center shrink-0">
              <span className="font-mono text-xs sm:text-sm font-bold text-white tabular-nums">
                {econ.airportsCount}/{WORLD_AIRPORTS.length} {t.hud.airportsOwned}
              </span>
            </div>
          </div>
        </header>

        {/* Feedback Toast */}
        {toast && (
          <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 pt-3">
            <div
              className={`rounded-2xl px-4 py-2.5 text-sm font-bold shadow-md ${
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

      {/* Mobile Bottom Dock (Illustrated Icon-only) */}
      <nav className="fixed bottom-0 inset-x-0 z-40 lg:hidden bg-[#10151D]/95 backdrop-blur-md border-t border-white/10 grid grid-cols-5 gap-1.5 px-2.5 py-2">
        {bottomNavItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-label={item.label}
              onClick={() => handleNav(item.id)}
              className={`relative flex flex-col items-center justify-center py-2 rounded-2xl transition-all duration-200 ${
                active
                  ? 'bg-gradient-to-b from-[#F7CA44]/22 to-[#F7CA44]/8 border border-[#F7CA44]/40 shadow-[0_4px_14px_rgba(247,202,68,0.18)] scale-[1.03]'
                  : 'bg-white/[0.03] border border-transparent hover:bg-white/[0.07] opacity-85 hover:opacity-100'
              }`}
            >
              <NavDockIcon section={item.id} active={active} className="h-7 w-7" />
              {active && (
                <span className="mt-1 h-1 w-4 rounded-full bg-[#F7CA44]" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
};
