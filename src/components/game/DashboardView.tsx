import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Fuel,
  Globe2,
  Lock,
  Luggage,
  Package,
  Plane,
  PlaneLanding,
  PlaneTakeoff,
  Sparkles,
  Star,
  Users,
  X,
} from 'lucide-react';
import {
  getGroundEquipmentDef,
  getWorldAirportDef,
  GROUND_EQUIPMENT,
} from '../../data/airports';
import { getT } from '../../data/i18n';
import {
  computeAirportShiftPassiveIncome,
  computeAirportShiftUpkeep,
  computeCrewHireCost,
  computeEffectiveHandlingMinutes,
  computeGateCategoryUpgradeCost,
  computeGateExpandCost,
  computeGateUnlockCostForNumber,
  computeHandlingStepBreakdown,
  DAILY_FREE_CREW_AMOUNT,
  findFreeCompatibleGate,
  getAircraftClassTierInfo,
  getAirportAvailableEquipment,
  getAirportFlightBonusMultiplier,
  getAirportGates,
  getAirportGatesCount,
  getAirportHandlingStats,
  getDailyFreeCrewStatus,
  getEquipmentOwnedCount,
  getNextGateCategory,
  HandlingStepId,
  MAX_EQUIPMENT_PER_AIRPORT,
  MAX_PERMANENT_CREW,
} from '../../engine/finance';
import {
  findFreeRunwayIndex,
  getNextAffordableAirport,
  MS_PER_GAME_MINUTE,
} from '../../engine/gameEngine';
import { formatCurrency } from '../../engine/prng';
import {
  AirportStarTier,
  GameState,
  GroundEquipmentId,
  LanguageCode,
  NavSection,
} from '../../types/game';
import {
  AircraftSilhouetteBadge,
  AirportHubIllustration,
  AirportStandIllustration,
  GroundCrewImage,
  GroundEquipmentImage,
  RunwayStripVisual,
} from '../common/AviationVisuals';

interface DashboardViewProps {
  game: GameState;
  language: LanguageCode;
  onLandFlight: (flightId: string, preferredGateId?: string) => void;
  onDispatchFlight: (flightId: string) => void;
  onTakeoffFlight: (flightId: string) => void;
  onHireCrew: (airportId: string) => void;
  onBuyEquipment: (airportId: string, eqId: GroundEquipmentId) => void;
  onNextShift: () => void;
  onSwitchAirport: (airportId: string) => void;
  onUpgradeAirportStar: (airportId: string) => void;
  onExpandGates: (airportId: string, targetGateNumber?: number) => void;
  onUpgradeGateCategory: (airportId: string, gateId: string) => void;
  onNavigate: (tab: NavSection) => void;
}

const StarTierIcons: React.FC<{ tier: AirportStarTier }> = ({ tier }) => (
  <span className="inline-flex items-center gap-0.5" aria-hidden="true">
    {Array.from({ length: tier }).map((_, idx) => (
      <Star key={idx} className="h-4 w-4 fill-[#F59E0B] text-[#D97706]" />
    ))}
  </span>
);

function formatHandlingCountdown(endsAt: number, now: number): string {
  const remainingMs = Math.max(0, endsAt - now);
  const remainingGameSeconds = Math.ceil((remainingMs / MS_PER_GAME_MINUTE) * 60);
  const mins = Math.floor(remainingGameSeconds / 60);
  const secs = remainingGameSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function getHandlingProgressPct(
  startedAt: number | undefined,
  endsAt: number | undefined,
  now: number
): number {
  if (!startedAt || !endsAt || endsAt <= startedAt) return 0;
  const pct = ((now - startedAt) / (endsAt - startedAt)) * 100;
  return Math.max(0, Math.min(100, pct));
}

function formatSecondsClock(totalGameSec: number): string {
  const safe = Math.max(0, Math.round(totalGameSec));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function renderHandlingStepIcon(id: HandlingStepId) {
  switch (id) {
    case 'deboarding':
      return <PlaneLanding className="h-4 w-4" />;
    case 'baggage_unload':
      return <Luggage className="h-4 w-4" />;
    case 'refuel':
      return <Fuel className="h-4 w-4" />;
    case 'cleaning':
      return <Sparkles className="h-4 w-4" />;
    case 'cargo_load':
      return <Package className="h-4 w-4" />;
    case 'boarding':
      return <Users className="h-4 w-4" />;
  }
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  game,
  language,
  onLandFlight,
  onDispatchFlight,
  onTakeoffFlight,
  onHireCrew,
  onBuyEquipment,
  onNextShift,
  onSwitchAirport,
  onUpgradeAirportStar: _onUpgradeAirportStar,
  onExpandGates,
  onUpgradeGateCategory,
  onNavigate,
}) => {
  const t = getT(language);
  const activeAp =
    game.airports.find((a) => a.id === game.activeAirportId) ?? game.airports[0];
  const def = getWorldAirportDef(activeAp.id);
  const activeQueue = game.queuesByAirport[activeAp.id] ?? game.incomingFlights;

  const [now, setNow] = useState(() => Date.now());
  const hasRunwayActive = activeQueue.some(
    (f) => f.handlingStatus === 'runway_landing' || f.handlingStatus === 'runway_takeoff'
  );
  const hasHandlingActive = activeQueue.some((f) => f.handlingStatus === 'handling');
  const hasCooldownActive = (game.dailyFreeCrewResetAt ?? 0) > now;

  useEffect(() => {
    if (!hasRunwayActive) return;
    let rafId = 0;
    const frame = () => {
      setNow(Date.now());
      rafId = window.requestAnimationFrame(frame);
    };
    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, [hasRunwayActive]);

  useEffect(() => {
    if (hasRunwayActive || (!hasHandlingActive && !hasCooldownActive)) return;
    setNow(Date.now());
    const id = window.setInterval(
      () => setNow(Date.now()),
      hasHandlingActive ? 100 : 15000
    );
    return () => window.clearInterval(id);
  }, [hasRunwayActive, hasHandlingActive, hasCooldownActive]);

  const gates = getAirportGates(activeAp);
  const gatesCount = getAirportGatesCount(activeAp);
  const gateExpandCost = computeGateExpandCost(activeAp);
  const passiveIncome = computeAirportShiftPassiveIncome(activeAp);
  const upkeep = computeAirportShiftUpkeep(activeAp);
  const flightBonusPct = Math.round(
    (getAirportFlightBonusMultiplier(activeAp) - 1) * 100
  );

  const { totalCrew, busyCrew, freeCrew } = getAirportHandlingStats(
    activeAp,
    activeQueue
  );
  const dailyFree = getDailyFreeCrewStatus(game, now);
  const crewHireCost = computeCrewHireCost(activeAp);
  const availableEq = getAirportAvailableEquipment(activeAp);

  const remainingFlights = activeQueue.filter((f) => f.handlingStatus !== 'done');
  const waitingLandingFlights = activeQueue.filter(
    (f) => f.handlingStatus === 'waiting_landing'
  );
  const waitingTakeoffFlights = activeQueue.filter(
    (f) => f.handlingStatus === 'waiting_takeoff'
  );
  const freeRunwayIdx = findFreeRunwayIndex(activeAp.id, activeQueue);
  const isAnyRunwayFree = freeRunwayIdx !== null;

  const gateOccupancyMap = new Map<string, (typeof activeQueue)[number]>();
  for (const f of activeQueue) {
    if (
      (f.handlingStatus === 'runway_landing' ||
        f.handlingStatus === 'queued' ||
        f.handlingStatus === 'handling') &&
      f.assignedGateId
    ) {
      gateOccupancyMap.set(f.assignedGateId, f);
    }
  }

  const hasAnyLandableOrActive = activeQueue.some(
    (f) =>
      f.handlingStatus === 'runway_landing' ||
      f.handlingStatus === 'runway_takeoff' ||
      f.handlingStatus === 'handling' ||
      f.handlingStatus === 'queued' ||
      f.handlingStatus === 'waiting_takeoff' ||
      (f.handlingStatus === 'waiting_landing' &&
        findFreeCompatibleGate(activeAp, activeQueue, f.category).hasAnyCompatible)
  );
  const nextWorldAirport = getNextAffordableAirport(game);

  const [selectedFlightId, setSelectedFlightId] = useState<string | null>(
    remainingFlights[0]?.id ?? activeQueue[0]?.id ?? null
  );
  const [selectedGateId, setSelectedGateId] = useState<string | null>(null);
  const [selectedRunwayIdx, setSelectedRunwayIdx] = useState<number | null>(null);
  const standSliderRef = useRef<HTMLDivElement | null>(null);

  const slideStands = (direction: 'left' | 'right') => {
    const el = standSliderRef.current;
    if (!el) return;
    const slideWidth = el.clientWidth;
    if (slideWidth <= 0) return;
    const currentIndex = Math.round(el.scrollLeft / slideWidth);
    const nextIndex = Math.max(
      0,
      Math.min(def.maxGates - 1, currentIndex + (direction === 'left' ? -1 : 1))
    );
    const targetChild = el.children[nextIndex] as HTMLElement | undefined;
    el.scrollTo({
      left: targetChild ? targetChild.offsetLeft : nextIndex * slideWidth,
      behavior: 'smooth',
    });
  };

  useEffect(() => {
    if (selectedGateId) {
      const stillValidGate = gates.some((g) => g.id === selectedGateId);
      const isOccupied = gateOccupancyMap.has(selectedGateId);
      if (!stillValidGate || isOccupied) {
        setSelectedGateId(null);
      }
    }
  }, [gates, selectedGateId, activeQueue]);

  useEffect(() => {
    setSelectedRunwayIdx(null);
    if (standSliderRef.current) {
      standSliderRef.current.scrollLeft = 0;
    }
  }, [activeAp.id]);

  useEffect(() => {
    const stillExists = activeQueue.some((f) => f.id === selectedFlightId);
    const selectedObj = activeQueue.find((f) => f.id === selectedFlightId);
    if (!stillExists || (selectedObj && selectedObj.handlingStatus === 'done')) {
      setSelectedFlightId(remainingFlights[0]?.id ?? activeQueue[0]?.id ?? null);
    }
  }, [activeQueue, selectedFlightId]);

  const selectedFlight =
    activeQueue.find((f) => f.id === selectedFlightId) ??
    remainingFlights[0] ??
    activeQueue[0] ??
    null;

  const getLandingBlockState = (
    flt: typeof selectedFlight
  ): 'need_category' | 'gate_busy' | 'runway_busy' | null => {
    if (!flt || flt.handlingStatus !== 'waiting_landing') return null;
    const { gate, hasAnyCompatible } = findFreeCompatibleGate(
      activeAp,
      activeQueue,
      flt.category,
      selectedGateId ?? undefined
    );
    if (!hasAnyCompatible) return 'need_category';
    if (!gate) return 'gate_busy';
    if (!isAnyRunwayFree) return 'runway_busy';
    return null;
  };

  const getLandingBlockReason = (flt: typeof selectedFlight) => {
    const state = getLandingBlockState(flt);
    if (state === 'need_category' && flt) {
      return language === 'bn' ? `গেট Cat ${flt.category}` : `Cat ${flt.category} Gate`;
    }
    if (state === 'gate_busy') {
      return language === 'bn' ? 'গেট ব্যস্ত' : 'Gate Busy';
    }
    if (state === 'runway_busy') {
      return language === 'bn' ? 'রানওয়ে ব্যস্ত' : 'Runway Busy';
    }
    return null;
  };

  const getFlightBlockReason = (flt: typeof selectedFlight) => {
    if (!flt) return null;
    if (flt.handlingStatus === 'waiting_landing') {
      return getLandingBlockReason(flt);
    }
    if (flt.handlingStatus !== 'queued') return null;
    if (!flt.assignedGateId) {
      const { gate, hasAnyCompatible } = findFreeCompatibleGate(
        activeAp,
        activeQueue,
        flt.category
      );
      if (!hasAnyCompatible) {
        return language === 'bn'
          ? `গেট Cat ${flt.category}`
          : `Cat ${flt.category} Gate`;
      }
      if (!gate) {
        return language === 'bn' ? 'গেট ব্যস্ত' : 'Gate Busy';
      }
    }
    const maxCrewWithDaily =
      freeCrew + (dailyFree.availableCount > 0 ? DAILY_FREE_CREW_AMOUNT : 0);
    if (maxCrewWithDaily < flt.requiredCrew) return t.tower.needCrewErr;
    if (game.cash < flt.serviceCost) return t.tower.lowCashErr;
    return null;
  };

  return (
    <div className="space-y-6">
      {/* Operating Airport Clay Hub Card */}
      <section className="rounded-[28px] bg-[#FAF0DE] p-5 sm:p-6 text-[#26201C] shadow-xl">
        <div className="flex flex-col items-center gap-3">
          <div className="flex flex-col items-center text-center">
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#26201C] leading-tight">
              {language === 'bn' ? def.nameBn : def.nameEn} ({activeAp.iata})
            </h2>
            <div className="mt-1 inline-flex items-center gap-1.5 text-sm font-bold text-[#5E544C]">
              <StarTierIcons tier={activeAp.starTier} />
              <span>{t.starShort[activeAp.starTier]}</span>
            </div>
          </div>

          <AirportHubIllustration
            iata={activeAp.iata}
            accentColor={def.accentColor}
            unlocked
            className="h-52 w-52 sm:h-60 sm:w-60"
          />

          <div className="w-full space-y-3">
            {game.airports.length > 1 && (
              <div className="flex flex-wrap items-center justify-center gap-2">
                <span className="text-sm font-bold text-[#5E544C] mr-1">
                  {t.tower.switchAirport}:
                </span>
                {game.airports.map((ap) => (
                  <button
                    key={ap.id}
                    type="button"
                    onClick={() => onSwitchAirport(ap.id)}
                    className={`rounded-xl px-3.5 py-1.5 font-mono text-xs font-bold transition-colors ${
                      ap.id === activeAp.id
                        ? 'bg-[#26201C] text-[#F7CA44]'
                        : 'bg-[#EFE0CF] text-[#4A423C] hover:bg-[#E4D1BD]'
                    }`}
                  >
                    {ap.iata} · {ap.starTier}★
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="rounded-2xl bg-[#EFE0CF]/90 p-3">
                <div className="text-xs font-bold text-[#5E544C]">
                  {language === 'bn' ? 'রানওয়ে' : 'Runways'}
                </div>
                <div className="mt-0.5 font-mono text-base font-extrabold tabular-nums text-[#26201C]">
                  {def.runwaysCount}
                </div>
              </div>
              <div className="rounded-2xl bg-[#EFE0CF]/90 p-3">
                <div className="text-xs font-bold text-[#5E544C]">
                  {t.tower.gatesLabel}
                </div>
                <div className="mt-0.5 font-mono text-base font-extrabold tabular-nums text-[#26201C]">
                  {gatesCount}/{def.maxGates}
                </div>
              </div>
              <div className="rounded-2xl bg-[#EFE0CF]/90 p-3">
                <div className="text-xs font-bold text-[#5E544C]">
                  {t.airports.passiveBase}
                </div>
                <div className="mt-0.5 font-mono text-base font-extrabold tabular-nums text-[#169C5E]">
                  +{formatCurrency(passiveIncome)}
                </div>
              </div>
              <div className="rounded-2xl bg-[#EFE0CF]/90 p-3">
                <div className="text-xs font-bold text-[#5E544C]">
                  {t.fleet.upkeep}
                </div>
                <div className="mt-0.5 font-mono text-base font-extrabold tabular-nums text-[#DC2626]">
                  -{formatCurrency(upkeep)}
                </div>
              </div>
            </div>

            {flightBonusPct > 0 && (
              <div className="flex justify-center">
                <span className="rounded-xl bg-[#EFE0CF] px-3 py-1.5 font-mono text-xs font-bold text-[#166534]">
                  +{flightBonusPct}% {t.facilities.flightBonus}
                </span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Next Affordable World Airport Callout */}
      {nextWorldAirport && nextWorldAirport.canAfford && (
        <section className="rounded-3xl bg-[#169C5E] text-white p-4 sm:p-5 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/15">
              <Globe2 className="h-6 w-6" />
            </div>
            <div>
              <div className="text-xs font-bold text-white/90">
                {t.tower.nextAirportCard}
              </div>
              <div className="font-display text-lg font-bold">
                {language === 'bn'
                  ? nextWorldAirport.def.nameBn
                  : nextWorldAirport.def.nameEn}{' '}
                ({nextWorldAirport.def.iata}) ·{' '}
                <span className="font-mono tabular-nums">
                  {formatCurrency(nextWorldAirport.def.unlockPrice)}
                </span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('airports')}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-[#F7CA44] hover:bg-[#EBBF36] px-4 py-2.5 text-sm font-bold text-[#26201C] shrink-0 transition-colors"
          >
            <span>{t.tower.openAirportsMap}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </section>
      )}

      {/* Ground Crew & Equipment Operations Panel (Clean cards with clear 3D images) */}
      <section className="rounded-3xl bg-[#1C2430] border border-white/10 p-4 sm:p-5 space-y-3.5 shadow-lg">
        {/* Crew Card with Image — Direct Buy + 24h Free Crew (No Renting) */}
        <div className="rounded-2xl bg-[#151C26] border border-white/10 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
          <div className="flex items-center gap-3.5">
            <GroundCrewImage className="h-16 w-16 border border-white/10" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-base font-bold text-white">
                  {t.tower.crewLabel}
                </span>
                <span className="inline-flex h-8 min-w-[72px] items-center justify-center rounded-lg border border-[#169C5E]/40 bg-[#169C5E]/20 px-2.5 font-mono text-sm font-extrabold text-[#34D399] tabular-nums">
                  {freeCrew}/{totalCrew}
                </span>
                <span
                  className={`inline-flex h-8 min-w-[72px] items-center justify-center rounded-lg border px-2.5 text-sm font-extrabold tabular-nums transition-colors ${
                    dailyFree.availableCount > 0 || dailyFree.inUseFlightId
                      ? 'border-sky-400/50 bg-sky-500/25 text-sky-200'
                      : 'border-white/15 bg-white/5 text-white/40'
                  }`}
                >
                  {language === 'bn'
                    ? `ফ্রি ${DAILY_FREE_CREW_AMOUNT}`
                    : `Free ${DAILY_FREE_CREW_AMOUNT}`}
                </span>
              </div>

              {(busyCrew > 0 || dailyFree.inUseFlightId) && (
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs font-bold tabular-nums">
                  {busyCrew > 0 && (
                    <span className="rounded-lg bg-[#F7CA44]/20 px-2 py-0.5 text-[#F7CA44]">
                      {busyCrew} {t.tower.crewBusy}
                    </span>
                  )}
                  {dailyFree.inUseFlightId && (
                    <span className="rounded-lg bg-sky-500/20 px-2 py-0.5 text-sky-300">
                      {language === 'bn' ? 'ফ্রি ৩ কাজে আছে' : 'Free 3 Active'}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={
              activeAp.permanentCrew >= MAX_PERMANENT_CREW || game.cash < crewHireCost
            }
            onClick={() => onHireCrew(activeAp.id)}
            className={`min-h-[42px] rounded-xl px-4 py-2 text-xs sm:text-sm font-bold tabular-nums transition-colors ${
              activeAp.permanentCrew < MAX_PERMANENT_CREW && game.cash >= crewHireCost
                ? 'bg-[#F7CA44] hover:bg-[#EBBF36] text-[#26201C]'
                : 'bg-white/5 text-white/35 cursor-not-allowed'
            }`}
          >
            +1 {t.tower.hireCrewBtn} · {formatCurrency(crewHireCost)}
          </button>
        </div>

        {/* 4 Ground Equipment Cards with Clear Images and 0/50 Limits */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {GROUND_EQUIPMENT.map((eq) => {
            const ownedCount = getEquipmentOwnedCount(activeAp, eq.id);
            const isMaxed = ownedCount >= MAX_EQUIPMENT_PER_AIRPORT;
            const canBuy = !isMaxed && game.cash >= eq.buyCost;
            const eqTitle = language === 'bn' ? eq.nameBn : eq.nameEn;

            return (
              <div
                key={eq.id}
                className={`rounded-2xl p-3.5 border flex items-center gap-3.5 transition-colors ${
                  ownedCount > 0
                    ? 'bg-[#13251E] border-[#169C5E]/45'
                    : 'bg-[#151C26] border-white/10'
                }`}
              >
                <GroundEquipmentImage
                  id={eq.id}
                  alt={eqTitle}
                  className="h-16 w-16 border border-white/10"
                />

                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm sm:text-base font-bold text-white truncate">
                      {eqTitle}
                    </span>
                    <span
                      className={`rounded-lg px-2.5 py-0.5 font-mono text-xs sm:text-sm font-extrabold tabular-nums shrink-0 ${
                        ownedCount > 0
                          ? 'bg-[#169C5E]/25 text-[#34D399]'
                          : 'bg-white/10 text-white/85'
                      }`}
                    >
                      {ownedCount}/{MAX_EQUIPMENT_PER_AIRPORT}
                    </span>
                  </div>

                  {!isMaxed && (
                    <button
                      type="button"
                      disabled={!canBuy}
                      onClick={() => onBuyEquipment(activeAp.id, eq.id)}
                      className={`w-full min-h-[38px] rounded-xl px-3 py-1.5 text-xs sm:text-sm font-bold tabular-nums transition-colors ${
                        canBuy
                          ? 'bg-[#F7CA44] hover:bg-[#EBBF36] text-[#26201C]'
                          : 'bg-white/5 text-white/35 cursor-not-allowed'
                      }`}
                    >
                      {t.tower.buyGearBtn} {formatCurrency(eq.buyCost)}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Tactical Flight Dispatch & Apron Board */}
      <section className="space-y-4">
        {remainingFlights.length === 0 ? (
          <div className="rounded-[28px] bg-gradient-to-b from-[#FAF0DE] via-[#FAF0DE] to-[#F7EEBE] p-6 sm:p-7 text-center text-[#26201C] shadow-lg space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#DCFCE7] text-[#169C5E]">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h4 className="font-display text-xl font-bold">{t.tower.shiftDoneTitle}</h4>
            <button
              type="button"
              onClick={onNextShift}
              className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-[#169C5E] hover:bg-[#138550] px-6 py-3 text-base font-bold text-white shadow-md transition-colors"
            >
              <span>{t.tower.collectShiftBtn}</span>
              <ArrowRight className="h-5 w-5" />
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Left/Center: Runway Card(s) + Landing & Takeoff Queue + Gates & Stands + Inspector */}
            <div className="lg:col-span-7 space-y-4">
              {/* Standalone Runway Cards (রানওয়ে-1, রানওয়ে-2 ...) */}
              <div className="space-y-3">
                {def.runwayLabels.map((rwy, rwyIdx) => {
                  const [endA, endB] = rwy.split('/');
                  const endRight = endB ?? endA;
                  const runwayFlight =
                    activeQueue.find(
                      (f) =>
                        (f.handlingStatus === 'runway_landing' ||
                          f.handlingStatus === 'runway_takeoff') &&
                        (f.assignedRunwayIndex ?? 0) === rwyIdx
                    ) ?? null;
                  const runwayProgress =
                    runwayFlight &&
                    runwayFlight.runwayStartedAt &&
                    runwayFlight.runwayEndsAt &&
                    runwayFlight.runwayEndsAt > runwayFlight.runwayStartedAt
                      ? Math.max(
                          0,
                          Math.min(
                            1,
                            (now - runwayFlight.runwayStartedAt) /
                              (runwayFlight.runwayEndsAt - runwayFlight.runwayStartedAt)
                          )
                        )
                      : 0;
                  const runwayRemSec =
                    runwayFlight && runwayFlight.runwayEndsAt
                      ? Math.max(0, Math.ceil((runwayFlight.runwayEndsAt - now) / 1000))
                      : 0;
                  const isRunwaySelected = selectedRunwayIdx === rwyIdx;

                  return (
                    <div
                      key={rwy}
                      className="rounded-[26px] bg-gradient-to-b from-[#FAF0DE] via-[#FAF0DE] to-[#F7EEBE] p-5 sm:p-6 pb-6 sm:pb-7 text-[#26201C] space-y-4 shadow-xl"
                    >
                      <div className="text-center font-display text-xl sm:text-2xl font-extrabold text-[#26201C] tracking-tight">
                        {language === 'bn'
                          ? `রানওয়ে-${rwyIdx + 1}`
                          : `Runway-${rwyIdx + 1}`}
                      </div>

                      <RunwayStripVisual
                        endA={endA}
                        endB={endRight}
                        selected={isRunwaySelected}
                        activeFlight={
                          runwayFlight
                            ? {
                                aircraftCode: runwayFlight.aircraftCode,
                                direction:
                                  runwayFlight.handlingStatus === 'runway_landing'
                                    ? 'landing'
                                    : 'takeoff',
                                progress: runwayProgress,
                              }
                            : null
                        }
                        onClick={() => {
                          setSelectedRunwayIdx((prev) =>
                            prev === rwyIdx ? null : rwyIdx
                          );
                          if (runwayFlight) {
                            setSelectedFlightId(runwayFlight.id);
                          }
                        }}
                      />

                      {/* Floating Aircraft Info Panel when Runway is Selected */}
                      {isRunwaySelected && (
                        <div className="rounded-2xl bg-[#222B3A] border border-[#F7CA44]/45 p-3.5 text-white shadow-lg space-y-2.5 animate-in fade-in duration-150">
                          <div className="flex items-start justify-between gap-2">
                            <div className="text-xs font-bold text-[#F7CA44]">
                              {runwayFlight
                                ? runwayFlight.handlingStatus === 'runway_landing'
                                  ? language === 'bn'
                                    ? 'রানওয়েতে ল্যান্ডিং করছে'
                                    : 'Landing on Runway'
                                  : language === 'bn'
                                    ? 'রানওয়ে থেকে টেক অফ করছে'
                                    : 'Taking Off on Runway'
                                : language === 'bn'
                                  ? `রানওয়ে-${rwyIdx + 1} (${endA}/${endRight}) · খালি আছে`
                                  : `Runway-${rwyIdx + 1} (${endA}/${endRight}) · Clear`}
                            </div>
                            <button
                              type="button"
                              aria-label="Close"
                              onClick={() => setSelectedRunwayIdx(null)}
                              className="rounded-lg p-1 text-white/60 hover:bg-white/10 hover:text-white transition-colors"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>

                          {runwayFlight ? (
                            <div className="space-y-2.5">
                              <div className="flex items-center gap-3">
                                <AircraftSilhouetteBadge
                                  role={runwayFlight.role}
                                  code={runwayFlight.aircraftCode}
                                  className="h-14 w-14 shrink-0"
                                />
                                <div className="min-w-0 flex-1 space-y-1">
                                  <div className="flex flex-wrap items-center gap-2 font-mono text-sm font-extrabold">
                                    <span>{runwayFlight.aircraftCode}</span>
                                    <span
                                      className={
                                        runwayFlight.handlingStatus === 'runway_landing'
                                          ? 'text-[#F7CA44]'
                                          : 'text-[#34D399]'
                                      }
                                    >
                                      {runwayFlight.handlingStatus === 'runway_landing'
                                        ? `${runwayFlight.originIata} → ${runwayFlight.destinationIata}`
                                        : `${runwayFlight.destinationIata} → ${runwayFlight.originIata}`}
                                    </span>
                                  </div>
                                  <div className="text-xs font-bold text-white/80 truncate">
                                    {language === 'bn'
                                      ? `${runwayFlight.aircraftNameBn} · ${runwayFlight.airlineNameBn}`
                                      : `${runwayFlight.aircraftNameEn} · ${runwayFlight.airlineNameEn}`}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-white text-[#1D2634] font-mono text-xs font-black leading-none">
                                      {runwayFlight.category}
                                    </span>
                                    {runwayFlight.role === 'cargo' ||
                                    runwayFlight.passengers === 0 ? (
                                      <span className="inline-flex items-center gap-1 font-mono text-xs font-extrabold text-white/90">
                                        <Package className="h-3.5 w-3.5 text-white/75" />
                                        {runwayFlight.cargoTons}T
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 font-mono text-xs font-extrabold text-white/90">
                                        <Users className="h-3.5 w-3.5 text-white/75" />
                                        PAX-{runwayFlight.passengers}
                                      </span>
                                    )}
                                    {runwayFlight.assignedGateId && (
                                      <span className="rounded-md bg-white/10 px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#34D399]">
                                        → {runwayFlight.assignedGateId}
                                      </span>
                                    )}
                                    <span className="ml-auto font-mono text-xs font-extrabold text-[#F7CA44] tabular-nums">
                                      {runwayRemSec}s
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                                <div
                                  style={{ width: `${Math.round(runwayProgress * 100)}%` }}
                                  className={`h-full rounded-full ${
                                    runwayFlight.handlingStatus === 'runway_landing'
                                      ? 'bg-[#F7CA44]'
                                      : 'bg-[#34D399]'
                                  }`}
                                />
                              </div>
                            </div>
                          ) : (
                            <div className="text-xs font-semibold text-white/70">
                              {language === 'bn'
                                ? 'বর্তমানে কোনো বিমান রানওয়েতে নেই। নিচ থেকে ফ্রি স্ট্যান্ড সিলেক্ট করে বিমান ল্যান্ডিং বা টেক অফ করান।'
                                : 'No aircraft currently on runway. Pick a free stand below and clear a landing or takeoff.'}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Horizontal Slideable Stands / Gates Carousel Inside Runway Card */}
                      {rwyIdx === 0 && (
                        <div className="pt-3 border-t border-[#DFCEBC] space-y-3">
                          <div className="text-center space-y-1">
                            <div className="text-sm font-extrabold text-[#26201C] tabular-nums">
                              {language === 'bn'
                                ? `স্ট্যান্ড: ${gatesCount}/${def.maxGates}`
                                : `Stands: ${gatesCount}/${def.maxGates}`}
                            </div>
                            {selectedGateId && (
                              <div>
                                <span className="inline-block rounded-md bg-[#169C5E]/15 px-2.5 py-0.5 font-mono text-[11px] font-extrabold text-[#166534]">
                                  {language === 'bn'
                                    ? `সিলেক্ট: ${selectedGateId}`
                                    : `Selected: ${selectedGateId}`}
                                </span>
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 sm:gap-2.5">
                            <button
                              type="button"
                              aria-label="Previous stand"
                              onClick={() => slideStands('left')}
                              className="inline-flex h-12 w-8 sm:w-9 shrink-0 items-center justify-center rounded-2xl bg-[#EFE0CF] hover:bg-[#E4D1BD] border border-[#DFCEBC] text-[#26201C] shadow-sm transition-colors"
                            >
                              <ChevronLeft className="h-5 w-5" />
                            </button>

                            <div
                              ref={standSliderRef}
                              className="flex-1 min-w-0 flex items-stretch gap-0 overflow-x-auto overflow-y-hidden scroll-smooth touch-pan-x snap-x snap-mandatory [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
                            >
                              {Array.from({ length: def.maxGates }, (_, i) => i + 1).map(
                                (standNum) => {
                                  const ownedGate =
                                    gates.find((g) => g.number === standNum) ?? null;

                                  if (ownedGate) {
                                    const occupyingFlight =
                                      gateOccupancyMap.get(ownedGate.id) ?? null;
                                    const isFree = !occupyingFlight;
                                    const isChosenStand =
                                      isFree && selectedGateId === ownedGate.id;
                                    const nextCat = getNextGateCategory(
                                      ownedGate.category
                                    );
                                    const upgradeCost = computeGateCategoryUpgradeCost(
                                      activeAp,
                                      ownedGate.category
                                    );
                                    const canUpgrade =
                                      nextCat !== null &&
                                      upgradeCost !== null &&
                                      game.cash >= upgradeCost;

                                    return (
                                      <div
                                        key={`stand-${standNum}`}
                                        onClick={() => {
                                          if (isFree) {
                                            setSelectedGateId((prev) =>
                                              prev === ownedGate.id ? null : ownedGate.id
                                            );
                                          } else if (occupyingFlight) {
                                            setSelectedFlightId(occupyingFlight.id);
                                          }
                                        }}
                                        role="button"
                                        tabIndex={0}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter' || e.key === ' ') {
                                            e.preventDefault();
                                            if (isFree) {
                                              setSelectedGateId((prev) =>
                                                prev === ownedGate.id
                                                  ? null
                                                  : ownedGate.id
                                              );
                                            } else if (occupyingFlight) {
                                              setSelectedFlightId(occupyingFlight.id);
                                            }
                                          }
                                        }}
                                        className="w-full shrink-0 snap-center snap-always overflow-hidden px-3 py-2 transition-all text-center flex flex-col items-center justify-between gap-2 cursor-pointer"
                                      >
                                        <AirportStandIllustration
                                          occupied={Boolean(occupyingFlight)}
                                          selected={isChosenStand}
                                          className="h-24 w-full max-w-[164px] mx-auto"
                                        />

                                        <div className="flex items-center justify-center gap-1.5 pt-0.5">
                                          <span
                                            className={`font-mono text-sm font-extrabold tracking-tight transition-colors ${
                                              isChosenStand
                                                ? 'rounded-lg bg-[#169C5E] px-2.5 py-0.5 text-white shadow-sm'
                                                : 'text-[#26201C]'
                                            }`}
                                          >
                                            G{ownedGate.number}-{ownedGate.category}
                                          </span>
                                          {occupyingFlight && (
                                            <span className="rounded-md bg-[#222B3A] px-1.5 py-0.5 font-mono text-[11px] font-extrabold text-[#F7CA44]">
                                              {occupyingFlight.aircraftCode}
                                            </span>
                                          )}
                                        </div>

                                        {nextCat && upgradeCost !== null ? (
                                          <button
                                            type="button"
                                            disabled={!canUpgrade}
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              onUpgradeGateCategory(
                                                activeAp.id,
                                                ownedGate.id
                                              );
                                            }}
                                            className={`w-full max-w-[164px] rounded-xl px-2 py-1.5 font-mono text-[11px] font-extrabold tabular-nums transition-colors ${
                                              canUpgrade
                                                ? 'bg-[#F7CA44] hover:bg-[#EBBF36] text-[#1D2634] shadow-sm'
                                                : 'bg-[#E6D5C1] text-[#6E6359] cursor-not-allowed'
                                            }`}
                                          >
                                            {ownedGate.category}→{nextCat} ·{' '}
                                            {formatCurrency(upgradeCost)}
                                          </button>
                                        ) : (
                                          <div className="w-full max-w-[164px] rounded-xl bg-[#169C5E]/20 px-2 py-1 text-center font-mono text-[11px] font-extrabold text-[#166534]">
                                            MAX G
                                          </div>
                                        )}
                                      </div>
                                    );
                                  }

                                  const unlockCost = computeGateUnlockCostForNumber(
                                    activeAp,
                                    standNum
                                  );
                                  const canBuyStand = game.cash >= unlockCost;

                                  return (
                                    <div
                                      key={`stand-${standNum}`}
                                      className="w-full shrink-0 snap-center snap-always overflow-hidden px-3 py-2 text-[#26201C] flex flex-col items-center justify-between gap-2 text-center"
                                    >
                                      <AirportStandIllustration
                                        locked
                                        className="h-24 w-full max-w-[164px] mx-auto"
                                      />

                                      <div className="flex items-center justify-center pt-0.5">
                                        <span className="font-mono text-sm font-extrabold text-[#4A423C]">
                                          G{standNum}-A
                                        </span>
                                      </div>

                                      <button
                                        type="button"
                                        disabled={!canBuyStand}
                                        onClick={() =>
                                          onExpandGates(activeAp.id, standNum)
                                        }
                                        className={`w-full max-w-[164px] rounded-xl px-2 py-1.5 font-mono text-[11px] font-extrabold tabular-nums transition-colors ${
                                          canBuyStand
                                            ? 'bg-[#169C5E] hover:bg-[#138550] text-white shadow-sm'
                                            : 'bg-[#E6D5C1] text-[#6E6359] cursor-not-allowed'
                                        }`}
                                      >
                                        {formatCurrency(unlockCost)}
                                      </button>
                                    </div>
                                  );
                                }
                              )}
                            </div>

                            <button
                              type="button"
                              aria-label="Next stand"
                              onClick={() => slideStands('right')}
                              className="inline-flex h-12 w-8 sm:w-9 shrink-0 items-center justify-center rounded-2xl bg-[#EFE0CF] hover:bg-[#E4D1BD] border border-[#DFCEBC] text-[#26201C] shadow-sm transition-colors"
                            >
                              <ChevronRight className="h-5 w-5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Landing & Takeoff Waiting Queue Card */}
              <div className="rounded-[26px] bg-gradient-to-b from-[#FAF0DE] via-[#FAF0DE] to-[#F7EEBE] p-4 sm:p-5 text-[#26201C] space-y-3 shadow-xl">
                <div className="border-b border-[#DFCEBC] pb-2.5 text-center">
                  <h4 className="font-display text-xl sm:text-2xl font-extrabold text-[#26201C] tracking-tight">
                    {language === 'bn' ? 'ল্যান্ডিং - টেক অফ' : 'Landing - Takeoff'}
                  </h4>
                </div>

                {waitingLandingFlights.length === 0 && waitingTakeoffFlights.length === 0 ? (
                  <div className="py-3 flex items-center justify-center text-[#5E544C]/60">
                    <Plane className="h-5 w-5" />
                  </div>
                ) : (
                  <div className="space-y-2">
                    {waitingTakeoffFlights.map((flt) => (
                      <div
                        key={flt.id}
                        onClick={() => setSelectedFlightId(flt.id)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedFlightId(flt.id);
                          }
                        }}
                        className="rounded-2xl bg-[#222B3A] border border-[#169C5E]/60 px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-[#283345] transition-colors text-white"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 font-mono text-sm font-extrabold">
                            <span className="text-white">{flt.aircraftCode}</span>
                            <span className="text-[#34D399]">
                              {flt.destinationIata} → {flt.originIata}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-white text-[#1D2634] font-mono text-xs font-black leading-none shrink-0">
                              {flt.category}
                            </span>
                            {flt.role === 'cargo' || flt.passengers === 0 ? (
                              <>
                                <Package className="h-4 w-4 text-white/80" />
                                <span className="font-mono text-xs font-extrabold text-white/90 tabular-nums">
                                  {flt.cargoTons}T
                                </span>
                              </>
                            ) : (
                              <>
                                <Users className="h-4 w-4 text-white/80" />
                                <span className="font-mono text-xs font-extrabold text-white/90 tabular-nums">
                                  PAX-{flt.passengers}
                                </span>
                              </>
                            )}
                            <span className="font-mono text-xs font-extrabold text-[#34D399] tabular-nums">
                              +{formatCurrency(flt.grossPayout)}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          aria-label="Takeoff"
                          disabled={!isAnyRunwayFree}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedFlightId(flt.id);
                            onTakeoffFlight(flt.id);
                          }}
                          className={`inline-flex h-10 w-12 items-center justify-center rounded-xl shrink-0 transition-colors ${
                            isAnyRunwayFree
                              ? 'bg-[#169C5E] hover:bg-[#138550] text-white shadow-sm'
                              : 'bg-[#333E52] text-white/60 cursor-not-allowed'
                          }`}
                        >
                          {isAnyRunwayFree ? (
                            <PlaneTakeoff className="h-5 w-5" />
                          ) : (
                            <Clock className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    ))}

                    {waitingLandingFlights.map((flt) => {
                      const landState = getLandingBlockState(flt);
                      return (
                        <div
                          key={flt.id}
                          onClick={() => setSelectedFlightId(flt.id)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedFlightId(flt.id);
                            }
                          }}
                          className="rounded-2xl bg-[#222B3A] border border-white/10 px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-[#283345] transition-colors text-white"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2 font-mono text-sm font-extrabold">
                              <span className="text-white">{flt.aircraftCode}</span>
                              <span className="text-[#F7CA44]">
                                {flt.originIata} → {flt.destinationIata}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-white text-[#1D2634] font-mono text-xs font-black leading-none shrink-0">
                                {flt.category}
                              </span>
                              {flt.role === 'cargo' || flt.passengers === 0 ? (
                                <>
                                  <Package className="h-4 w-4 text-white/80" />
                                  <span className="font-mono text-xs font-extrabold text-white/90 tabular-nums">
                                    {flt.cargoTons}T
                                  </span>
                                </>
                              ) : (
                                <>
                                  <Users className="h-4 w-4 text-white/80" />
                                  <span className="font-mono text-xs font-extrabold text-white/90 tabular-nums">
                                    PAX-{flt.passengers}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>

                          <button
                            type="button"
                            aria-label="Land"
                            disabled={landState !== null}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedFlightId(flt.id);
                              onLandFlight(flt.id, selectedGateId ?? undefined);
                            }}
                            className={`inline-flex h-10 min-w-[3rem] px-2.5 items-center justify-center gap-1 rounded-xl shrink-0 transition-colors ${
                              landState === null
                                ? 'bg-[#F7CA44] hover:bg-[#EBBF36] text-[#1D2634] shadow-sm'
                                : 'bg-[#333E52] text-white/65 cursor-not-allowed'
                            }`}
                          >
                            {landState === null ? (
                              <PlaneLanding className="h-5 w-5" />
                            ) : landState === 'need_category' ? (
                              <>
                                <Lock className="h-3.5 w-3.5" />
                                <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-white/85 text-[#1D2634] font-mono text-[10px] font-black leading-none">
                                  {flt.category}
                                </span>
                              </>
                            ) : (
                              <Clock className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                {!hasAnyLandableOrActive && (
                  <div className="pt-2 border-t border-[#DFCEBC] flex justify-end">
                    <button
                      type="button"
                      onClick={onNextShift}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#169C5E] hover:bg-[#138550] px-3.5 py-1.5 text-xs font-bold text-white"
                    >
                      <span>{t.tower.collectShiftBtn}</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>

              <div className="rounded-3xl bg-[#1C2430] border border-white/10 p-4 space-y-3.5 shadow-lg">
                {/* Unlocked Gates (Category A-G + Upgrade) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white/85">
                      {language === 'bn'
                        ? `গেট ও ক্যাটাগরি (A–G) · ${gatesCount}/${def.maxGates}`
                        : `Gates & Category (A–G) · ${gatesCount}/${def.maxGates}`}
                    </span>
                    {gatesCount < def.maxGates && (
                      <button
                        type="button"
                        disabled={game.cash < gateExpandCost}
                        onClick={() => onExpandGates(activeAp.id)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-bold tabular-nums transition-colors ${
                          game.cash >= gateExpandCost
                            ? 'bg-[#169C5E] hover:bg-[#138550] text-white'
                            : 'bg-white/10 text-white/40 cursor-not-allowed'
                        }`}
                      >
                        +1 {t.tower.gatesLabel} (+3 {t.tower.crewLabel}) ·{' '}
                        {formatCurrency(gateExpandCost)}
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {gates.map((gate) => {
                      const occupyingFlight = gateOccupancyMap.get(gate.id);
                      const nextCat = getNextGateCategory(gate.category);
                      const upgradeCost = computeGateCategoryUpgradeCost(
                        activeAp,
                        gate.category
                      );
                      const canUpgradeGate =
                        nextCat !== null &&
                        upgradeCost !== null &&
                        game.cash >= upgradeCost;

                      return (
                        <div
                          key={gate.id}
                          className={`rounded-xl p-2.5 border space-y-2 ${
                            occupyingFlight
                              ? 'bg-[#2A2618] border-[#F7CA44]/50'
                              : 'bg-[#151C26] border-white/10'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono text-xs font-extrabold text-white">
                              G{gate.number}
                            </span>
                            <span className="rounded-md bg-[#F7CA44]/20 px-2 py-0.5 font-mono text-xs font-extrabold text-[#F7CA44]">
                              Cat {gate.category}
                            </span>
                          </div>

                          {occupyingFlight ? (
                            <div className="font-mono text-xs font-bold text-[#34D399] truncate">
                              {occupyingFlight.flightCode}
                            </div>
                          ) : nextCat && upgradeCost !== null ? (
                            <button
                              type="button"
                              disabled={!canUpgradeGate}
                              onClick={() => onUpgradeGateCategory(activeAp.id, gate.id)}
                              className={`w-full rounded-lg px-2 py-1 text-xs font-bold tabular-nums transition-colors ${
                                canUpgradeGate
                                  ? 'bg-[#F7CA44] hover:bg-[#EBBF36] text-[#26201C]'
                                  : 'bg-white/10 text-white/45 cursor-not-allowed'
                              }`}
                            >
                              {gate.category}→{nextCat} · {formatCurrency(upgradeCost)}
                            </button>
                          ) : (
                            <div className="text-xs font-bold text-[#34D399]">MAX G</div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Interactive Flight Stand Cards */}
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 pt-1 border-t border-white/10">
                  {activeQueue.map((flt, idx) => {
                    const isDone = flt.handlingStatus === 'done';
                    const isHandling = flt.handlingStatus === 'handling';
                    const isSelected = selectedFlight?.id === flt.id;
                    const countdown =
                      isHandling && flt.handlingEndsAt
                        ? formatHandlingCountdown(flt.handlingEndsAt, now)
                        : null;

                    return (
                      <button
                        key={flt.id}
                        type="button"
                        onClick={() => setSelectedFlightId(flt.id)}
                        className={`rounded-2xl p-2.5 text-left transition-all border ${
                          isSelected
                            ? 'bg-[#283446] border-[#F7CA44] ring-1 ring-[#F7CA44]/40'
                            : isHandling
                              ? 'bg-[#2A2618] border-[#F7CA44]/50'
                              : isDone
                                ? 'bg-[#141A23] border-white/5 opacity-55'
                                : 'bg-[#171F2B] border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs font-bold text-[#F7CA44]">
                            Cat {flt.category}
                          </span>
                          {isDone ? (
                            <Check className="h-4 w-4 text-[#34D399]" />
                          ) : isHandling ? (
                            <span className="font-mono text-xs font-bold text-[#F7CA44] tabular-nums">
                              {countdown}
                            </span>
                          ) : (
                            <Plane
                              className={`h-4 w-4 ${
                                flt.isOwnFleet ? 'text-[#34D399]' : 'text-[#F7CA44]'
                              }`}
                            />
                          )}
                        </div>
                        <div className="mt-1 font-mono text-xs font-extrabold text-white truncate">
                          {flt.flightCode}
                        </div>
                        <div className="font-mono text-xs font-semibold text-white/75 truncate">
                          #{idx + 1} · {flt.aircraftCode}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Selected Flight Inspector Card */}
              {selectedFlight && (() => {
                const effMinutes = computeEffectiveHandlingMinutes(
                  activeAp,
                  selectedFlight.handlingMinutes,
                  selectedFlight.requiredEquipment
                );
                const blockReason = getFlightBlockReason(selectedFlight);
                const isHandling = selectedFlight.handlingStatus === 'handling';
                const isDone = selectedFlight.handlingStatus === 'done';
                const progressPct = isHandling
                  ? getHandlingProgressPct(
                      selectedFlight.handlingStartedAt,
                      selectedFlight.handlingEndsAt,
                      now
                    )
                  : isDone
                    ? 100
                    : 0;
                const timerStr =
                  isHandling && selectedFlight.handlingEndsAt
                    ? formatHandlingCountdown(selectedFlight.handlingEndsAt, now)
                    : null;
                const breakdown = computeHandlingStepBreakdown(
                  activeAp,
                  selectedFlight,
                  MS_PER_GAME_MINUTE,
                  now
                );
                const classTier = getAircraftClassTierInfo(selectedFlight.category);
                const assignedGateObj = selectedFlight.assignedGateId
                  ? gates.find((g) => g.id === selectedFlight.assignedGateId)
                  : null;

                return (
                  <article className="rounded-[26px] bg-gradient-to-b from-[#FAF0DE] via-[#FAF0DE] to-[#F7EEBE] p-5 text-[#26201C] shadow-xl space-y-4">
                    <div className="flex items-center justify-between gap-3 border-b border-[#DFCEBC] pb-3">
                      <div>
                        <div className="font-mono text-sm sm:text-base font-extrabold text-[#26201C]">
                          {selectedFlight.flightCode} · {selectedFlight.originIata} →{' '}
                          {selectedFlight.destinationIata}
                        </div>
                        <div className="text-xs sm:text-sm font-bold text-[#5E544C]">
                          {language === 'bn'
                            ? selectedFlight.airlineNameBn
                            : selectedFlight.airlineNameEn}{' '}
                          · {selectedFlight.aircraftCode} ·{' '}
                          {language === 'bn' ? classTier.shortBn : classTier.shortEn}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="rounded-xl bg-[#26201C] px-2.5 py-1 font-mono text-xs font-extrabold text-[#F7CA44]">
                          Cat {selectedFlight.category}
                        </span>
                        <span
                          className={`rounded-xl px-3 py-1 text-xs font-bold ${
                            selectedFlight.isOwnFleet
                              ? 'bg-[#DCFCE7] text-[#166534]'
                              : 'bg-[#EFE0CF] text-[#4A423C]'
                          }`}
                        >
                          {selectedFlight.isOwnFleet
                            ? t.tower.ownPlaneTag
                            : t.tower.visitingTag}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3.5">
                      <AircraftSilhouetteBadge
                        role={selectedFlight.role}
                        code={selectedFlight.aircraftCode}
                        className="h-20 w-20 sm:h-24 sm:w-24 shrink-0"
                      />

                      <div className="flex-1 min-w-0 space-y-2">
                        <div className="font-display text-lg font-extrabold leading-snug">
                          {language === 'bn'
                            ? selectedFlight.aircraftNameBn
                            : selectedFlight.aircraftNameEn}
                        </div>

                        <div className="grid grid-cols-3 gap-1.5 text-xs">
                          <div className="rounded-xl bg-[#EFE0CF]/90 p-2">
                            <div className="text-[11px] font-bold text-[#5E544C] truncate">
                              {t.tower.handlingTime}
                            </div>
                            <div className="font-mono text-xs sm:text-sm font-extrabold tabular-nums whitespace-nowrap">
                              {formatSecondsClock(breakdown.totalGameSec)}
                            </div>
                          </div>
                          <div className="rounded-xl bg-[#EFE0CF]/90 p-2">
                            <div className="text-[11px] font-bold text-[#5E544C] truncate">
                              {t.tower.crewNeed}
                            </div>
                            <div
                              className={`font-mono text-xs sm:text-sm font-extrabold tabular-nums whitespace-nowrap ${
                                freeCrew >= selectedFlight.requiredCrew ||
                                isHandling ||
                                isDone
                                  ? 'text-[#26201C]'
                                  : 'text-[#DC2626]'
                              }`}
                            >
                              {selectedFlight.requiredCrew}
                            </div>
                          </div>
                          <div className="rounded-xl bg-[#EFE0CF]/90 p-2">
                            <div className="text-[11px] font-bold text-[#5E544C] truncate">
                              {t.tower.netEarn}
                            </div>
                            <div className="font-mono text-xs sm:text-sm font-extrabold text-[#169C5E] tabular-nums whitespace-nowrap">
                              +{formatCurrency(selectedFlight.netIncome)}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-[#5E544C]">
                          {assignedGateObj && (
                            <span className="font-mono text-[#26201C]">
                              {language === 'bn'
                                ? `স্ট্যান্ড G${assignedGateObj.number}`
                                : `Stand G${assignedGateObj.number}`}
                            </span>
                          )}
                          {selectedFlight.passengers > 0 && (
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Users className="h-3.5 w-3.5" />
                              {selectedFlight.passengers} {t.tower.passengers}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Package className="h-3.5 w-3.5" />
                            {selectedFlight.cargoTons} {t.tower.tons}
                          </span>
                          <span className="font-mono tabular-nums text-[#DC2626]">
                            -{formatCurrency(selectedFlight.serviceCost)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* 6-Step Handling Breakdown Panel (Class-Based Timers) */}
                    <div className="rounded-2xl bg-[#151C26] border border-[#2A3444] p-3.5 text-white space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs font-bold text-white/90">
                          {language === 'bn' ? 'হ্যান্ডলিং ধাপ' : 'Handling'}
                          <span className="text-white/55 font-semibold">
                            {' · '}
                            {language === 'bn' ? classTier.labelBn : classTier.labelEn}
                          </span>
                        </div>
                        <div className="font-mono text-xs font-extrabold tabular-nums text-[#FBBF24]">
                          {isHandling && timerStr
                            ? `${timerStr} / ${formatSecondsClock(breakdown.totalGameSec)}`
                            : isDone
                              ? `00:00 / ${formatSecondsClock(breakdown.totalGameSec)}`
                              : formatSecondsClock(breakdown.totalGameSec)}
                        </div>
                      </div>

                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                        {breakdown.steps.map((step) => {
                          const stepDone = step.status === 'done';
                          const stepActive = step.status === 'active';
                          return (
                            <div
                              key={step.id}
                              className="flex flex-col items-center text-center gap-1.5"
                            >
                              <span
                                className={`rounded-md px-1.5 py-0.5 font-mono text-xs font-extrabold tabular-nums ${
                                  stepDone
                                    ? 'bg-[#169C5E]/25 text-[#34D399]'
                                    : stepActive
                                      ? 'bg-[#D97706] text-white'
                                      : 'bg-[#1E2735] text-white/85'
                                }`}
                              >
                                {stepDone
                                  ? formatSecondsClock(step.durationSec)
                                  : formatSecondsClock(step.remainingSec)}
                              </span>

                              <div
                                className={`relative flex h-11 w-full items-center justify-center rounded-xl border transition-colors ${
                                  stepDone
                                    ? 'bg-[#D97706]/20 border-[#F59E0B] text-[#FBBF24]'
                                    : stepActive
                                      ? 'bg-[#D97706]/30 border-[#FBBF24] text-[#FBBF24] ring-1 ring-[#FBBF24]/50'
                                      : 'bg-[#1E2735] border-white/10 text-white/80'
                                }`}
                              >
                                {renderHandlingStepIcon(step.id)}
                                {stepDone && (
                                  <Check className="absolute top-1 right-1 h-3 w-3 text-[#34D399]" />
                                )}
                              </div>

                              <span className="text-[11px] font-bold text-white/85 truncate w-full">
                                {language === 'bn' ? step.labelBn : step.labelEn}
                              </span>
                            </div>
                          );
                        })}
                      </div>

                      {(isHandling || isDone) && (
                        <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                          <div
                            className={`h-full rounded-full transition-all duration-150 ${
                              isDone ? 'bg-[#34D399]' : 'bg-[#F59E0B]'
                            }`}
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                      )}
                    </div>

                    <div className="pt-0.5">
                      {isDone ? (
                        <div className="w-full inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-[#DCFCE7] text-sm font-bold text-[#166534]">
                          <CheckCircle2 className="h-4 w-4" />
                          {t.tower.servicedDone}
                        </div>
                      ) : selectedFlight.handlingStatus === 'runway_landing' ||
                        selectedFlight.handlingStatus === 'runway_takeoff' ? (
                        <div className="w-full inline-flex min-h-[46px] items-center justify-between rounded-2xl bg-[#222B3A] px-4 py-2 text-sm font-bold text-white">
                          <span className="inline-flex items-center gap-2 text-[#F7CA44]">
                            <Plane className="h-4 w-4 rotate-45" />
                            {selectedFlight.handlingStatus === 'runway_landing'
                              ? language === 'bn'
                                ? 'রানওয়ে দিয়ে স্ট্যান্ডে আসছে...'
                                : 'Landing on runway...'
                              : language === 'bn'
                                ? 'রানওয়ে দিয়ে টেক অফ করছে...'
                                : 'Taking off on runway...'}
                          </span>
                          <span className="font-mono text-sm font-extrabold tabular-nums text-[#34D399]">
                            {selectedFlight.runwayEndsAt
                              ? `${Math.max(
                                  0,
                                  Math.ceil((selectedFlight.runwayEndsAt - now) / 1000)
                                )}s`
                              : ''}
                          </span>
                        </div>
                      ) : selectedFlight.handlingStatus === 'waiting_takeoff' ? (
                        <button
                          type="button"
                          disabled={!isAnyRunwayFree}
                          onClick={() => onTakeoffFlight(selectedFlight.id)}
                          className={`w-full inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-bold transition-colors ${
                            isAnyRunwayFree
                              ? 'bg-[#169C5E] hover:bg-[#138550] text-white'
                              : 'bg-[#E5D5C3] text-[#807368] cursor-not-allowed'
                          }`}
                        >
                          <PlaneTakeoff className="h-4 w-4" />
                          <span>
                            {!isAnyRunwayFree
                              ? language === 'bn'
                                ? 'রানওয়ে ব্যস্ত'
                                : 'Runway Busy'
                              : language === 'bn'
                                ? `টেক অফ করান (+${formatCurrency(selectedFlight.grossPayout)})`
                                : `Clear Takeoff (+${formatCurrency(selectedFlight.grossPayout)})`}
                          </span>
                        </button>
                      ) : selectedFlight.handlingStatus === 'waiting_landing' ? (
                        <button
                          type="button"
                          disabled={blockReason !== null}
                          onClick={() =>
                            onLandFlight(selectedFlight.id, selectedGateId ?? undefined)
                          }
                          className={`w-full inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-bold transition-colors ${
                            blockReason === null
                              ? 'bg-[#26201C] hover:bg-[#3A312B] text-white'
                              : 'bg-[#E5D5C3] text-[#807368] cursor-not-allowed'
                          }`}
                        >
                          <PlaneLanding className="h-4 w-4" />
                          <span>
                            {blockReason
                              ? blockReason
                              : language === 'bn'
                                ? 'রানওয়েতে ল্যান্ডিং করান'
                                : 'Land on Runway'}
                          </span>
                        </button>
                      ) : isHandling ? (
                        <div className="w-full inline-flex min-h-[46px] items-center justify-between rounded-2xl bg-[#26201C] px-4 py-2 text-sm font-bold text-white">
                          <span className="inline-flex items-center gap-2 text-[#F7CA44]">
                            <Clock className="h-4 w-4 animate-spin" />
                            {t.tower.handlingActive}
                          </span>
                          <span className="font-mono text-base font-extrabold tabular-nums text-[#34D399]">
                            {timerStr}
                          </span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={blockReason !== null}
                          onClick={() => onDispatchFlight(selectedFlight.id)}
                          className={`w-full inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-bold transition-colors ${
                            blockReason === null
                              ? 'bg-[#26201C] hover:bg-[#3A312B] text-white'
                              : 'bg-[#E5D5C3] text-[#807368] cursor-not-allowed'
                          }`}
                        >
                          <PlaneLanding className="h-4 w-4" />
                          <span>
                            {blockReason
                              ? blockReason
                              : `${t.tower.dispatchBtn} · ${effMinutes} ${t.tower.minutesShort} (-${formatCurrency(selectedFlight.serviceCost)})`}
                          </span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })()}
            </div>

            {/* Right Column: Live Flight Queue */}
            <div className="lg:col-span-5 space-y-2.5">
              {activeQueue.map((flight) => {
                const isDone = flight.handlingStatus === 'done';
                const isHandling = flight.handlingStatus === 'handling';
                const isSelected = selectedFlight?.id === flight.id;
                const blockReason = getFlightBlockReason(flight);
                const effMinutes = computeEffectiveHandlingMinutes(
                  activeAp,
                  flight.handlingMinutes,
                  flight.requiredEquipment
                );
                const timerStr =
                  isHandling && flight.handlingEndsAt
                    ? formatHandlingCountdown(flight.handlingEndsAt, now)
                    : null;

                return (
                  <div
                    key={flight.id}
                    onClick={() => setSelectedFlightId(flight.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedFlightId(flight.id);
                      }
                    }}
                    className={`rounded-2xl px-3.5 py-3 flex items-center justify-between gap-2.5 border cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-[#263142] border-[#F7CA44]'
                        : isHandling
                          ? 'bg-[#2A2618] border-[#F7CA44]/40'
                          : isDone
                            ? 'bg-[#18202B]/70 border-white/5 opacity-60'
                            : 'bg-[#1D2634] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                            isDone
                              ? 'bg-[#34D399]'
                              : isHandling
                                ? 'bg-[#F7CA44] animate-pulse'
                                : flight.isOwnFleet
                                  ? 'bg-sky-400'
                                  : 'bg-white/60'
                          }`}
                        />
                        <span className="font-mono text-xs sm:text-sm font-extrabold text-white">
                          {flight.flightCode}
                        </span>
                        <span className="rounded-md bg-[#F7CA44]/20 px-1.5 py-0.5 font-mono text-xs font-extrabold text-[#F7CA44]">
                          Cat {flight.category}
                        </span>
                        <span className="font-mono text-xs font-semibold text-white/75">
                          {flight.aircraftCode}
                        </span>
                        <span className="font-mono text-xs font-bold text-sky-300">
                          {flight.originIata}
                        </span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 pl-4 text-xs font-bold text-white/80">
                        <span>
                          {flight.requiredCrew} {t.tower.crewLabel}
                        </span>
                        <span>·</span>
                        <span>
                          {effMinutes} {t.tower.minutesShort}
                        </span>
                        {flight.requiredEquipment.map((eqId) => {
                          const hasIt = availableEq.has(eqId);
                          const eqDef = getGroundEquipmentDef(eqId);
                          return (
                            <span
                              key={eqId}
                              className={`rounded-md px-2 py-0.5 text-xs font-bold ${
                                hasIt
                                  ? 'bg-[#169C5E]/25 text-[#34D399]'
                                  : 'bg-white/10 text-white/75'
                              }`}
                            >
                              {language === 'bn' ? eqDef.shortBn : eqDef.shortEn}
                            </span>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-xs sm:text-sm font-extrabold text-[#34D399] tabular-nums">
                        +{formatCurrency(flight.netIncome)}
                      </span>
                      {isDone ? (
                        <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#169C5E]/20 text-[#34D399]">
                          <Check className="h-4 w-4" />
                        </span>
                      ) : flight.handlingStatus === 'waiting_takeoff' ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onTakeoffFlight(flight.id);
                          }}
                          className="min-h-[36px] rounded-xl bg-[#169C5E] hover:bg-[#138550] px-3 py-1.5 text-xs font-bold text-white transition-colors"
                        >
                          {language === 'bn' ? 'টেক অফ' : 'Takeoff'}
                        </button>
                      ) : flight.handlingStatus === 'waiting_landing' ? (
                        <button
                          type="button"
                          disabled={blockReason !== null}
                          onClick={(e) => {
                            e.stopPropagation();
                            onLandFlight(flight.id);
                          }}
                          className={`min-h-[36px] rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                            blockReason === null
                              ? 'bg-[#38BDF8] hover:bg-[#0EA5E9] text-[#0F172A]'
                              : 'bg-white/10 text-white/45 cursor-not-allowed'
                          }`}
                        >
                          {blockReason ?? (language === 'bn' ? 'ল্যান্ডিং' : 'Land')}
                        </button>
                      ) : isHandling ? (
                        <span className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-[#F7CA44]/20 px-2.5 py-1 font-mono text-xs font-bold text-[#F7CA44] tabular-nums">
                          <Clock className="h-3.5 w-3.5 animate-spin" />
                          {timerStr}
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={blockReason !== null}
                          onClick={(e) => {
                            e.stopPropagation();
                            onDispatchFlight(flight.id);
                          }}
                          className={`min-h-[36px] rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                            blockReason === null
                              ? 'bg-[#F7CA44] hover:bg-[#EBBF36] text-[#26201C]'
                              : 'bg-white/10 text-white/45 cursor-not-allowed'
                          }`}
                        >
                          {blockReason ?? t.tower.dispatchBtn}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
