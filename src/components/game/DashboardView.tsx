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
import { getWorldAirportDef } from '../../data/airports';
import { getT } from '../../data/i18n';
import {
  computeAirportShiftPassiveIncome,
  computeAirportShiftUpkeep,
  computeFlightXpBreakdown,
  computeGateCategoryUpgradeCost,
  computeGateUnlockCostForNumber,
  computeHandlingStepBreakdown,
  CONTRACT_CYCLES_PER_TIER,
  DAILY_FREE_CREW_AMOUNT,
  findFreeCompatibleGate,
  getAirportContractProgress,
  getAirportFlightBonusMultiplier,
  getAirportGates,
  getAirportGatesCount,
  getAirportHandlingStats,
  getDailyFreeCrewStatus,
  getFlightContractKey,
  getNextGateCategory,
  HandlingStepId,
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
  LanguageCode,
  NavSection,
} from '../../types/game';
import {
  AircraftSilhouetteBadge,
  AirlineBrandName,
  AirportHubIllustration,
  AirportStandIllustration,
  RunwayStripVisual,
} from '../common/AviationVisuals';

interface DashboardViewProps {
  game: GameState;
  language: LanguageCode;
  onLandFlight: (flightId: string, preferredGateId?: string) => void;
  onDispatchFlight: (flightId: string) => void;
  onTakeoffFlight: (flightId: string) => void;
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
  const passiveIncome = computeAirportShiftPassiveIncome(activeAp);
  const upkeep = computeAirportShiftUpkeep(activeAp);
  const flightBonusPct = Math.round(
    (getAirportFlightBonusMultiplier(activeAp) - 1) * 100
  );

  const { freeCrew } = getAirportHandlingStats(activeAp, activeQueue);
  const dailyFree = getDailyFreeCrewStatus(game, now);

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

  const nextWorldAirport = getNextAffordableAirport(game);

  const [selectedGateId, setSelectedGateId] = useState<string | null>(null);
  const [selectedRunwayIdx, setSelectedRunwayIdx] = useState<number | null>(null);
  const standSliderRef = useRef<HTMLDivElement | null>(null);
  const prevLandingIdsRef = useRef<Set<string>>(new Set());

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
    prevLandingIdsRef.current = new Set(
      activeQueue
        .filter((f) => f.handlingStatus === 'runway_landing')
        .map((f) => f.id)
    );
    if (standSliderRef.current) {
      standSliderRef.current.scrollLeft = 0;
    }
  }, [activeAp.id]);

  useEffect(() => {
    const currentLanding = activeQueue.filter(
      (f) => f.handlingStatus === 'runway_landing'
    );
    const newlyLanding = currentLanding.find(
      (f) => !prevLandingIdsRef.current.has(f.id)
    );
    prevLandingIdsRef.current = new Set(currentLanding.map((f) => f.id));

    if (newlyLanding?.assignedGateId && standSliderRef.current) {
      const assignedGate = gates.find(
        (g) => g.id === newlyLanding.assignedGateId
      );
      if (assignedGate) {
        const el = standSliderRef.current;
        const targetIndex = Math.max(0, assignedGate.number - 1);
        const targetChild = el.children[targetIndex] as HTMLElement | undefined;
        el.scrollTo({
          left: targetChild
            ? targetChild.offsetLeft
            : targetIndex * el.clientWidth,
          behavior: 'smooth',
        });
      }
    }
  }, [activeQueue, gates]);

  const getLandingBlockState = (
    flt: (typeof activeQueue)[number] | null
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

  const getLandingBlockReason = (flt: (typeof activeQueue)[number] | null) => {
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

  const getFlightBlockReason = (flt: (typeof activeQueue)[number] | null) => {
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
            className="w-full max-w-[300px] h-44 sm:h-52"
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
              <div className="min-w-0 overflow-hidden rounded-2xl bg-[#EFE0CF]/90 px-2.5 py-2.5 sm:p-3">
                <div className="text-[11px] sm:text-xs font-bold text-[#5E544C] whitespace-nowrap truncate">
                  {language === 'bn' ? 'রানওয়ে' : 'Runways'}
                </div>
                <div className="mt-0.5 font-mono text-sm sm:text-base font-extrabold tabular-nums text-[#26201C] whitespace-nowrap">
                  {def.runwaysCount}
                </div>
              </div>
              <div className="min-w-0 overflow-hidden rounded-2xl bg-[#EFE0CF]/90 px-2.5 py-2.5 sm:p-3">
                <div className="text-[11px] sm:text-xs font-bold text-[#5E544C] whitespace-nowrap truncate">
                  {t.tower.gatesLabel}
                </div>
                <div className="mt-0.5 font-mono text-sm sm:text-base font-extrabold tabular-nums text-[#26201C] whitespace-nowrap">
                  {gatesCount}/{def.maxGates}
                </div>
              </div>
              <div className="min-w-0 overflow-hidden rounded-2xl bg-[#EFE0CF]/90 px-2.5 py-2.5 sm:p-3">
                <div className="text-[11px] sm:text-xs font-bold text-[#5E544C] whitespace-nowrap truncate">
                  {t.airports.passiveBase}
                </div>
                <div className="mt-0.5 font-mono text-[13.5px] sm:text-base font-extrabold tabular-nums text-[#169C5E] whitespace-nowrap">
                  +{formatCurrency(passiveIncome)}
                </div>
              </div>
              <div className="min-w-0 overflow-hidden rounded-2xl bg-[#EFE0CF]/90 px-2.5 py-2.5 sm:p-3">
                <div className="text-[11px] sm:text-xs font-bold text-[#5E544C] whitespace-nowrap truncate">
                  {t.fleet.upkeep}
                </div>
                <div className="mt-0.5 font-mono text-[13.5px] sm:text-base font-extrabold tabular-nums text-[#DC2626] whitespace-nowrap">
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
          <div className="space-y-4">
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
                                  className="h-14 w-20 shrink-0"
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
                                  <div className="space-y-0.5">
                                    <div className="text-[11px] font-semibold text-white/80 truncate">
                                      {language === 'bn'
                                        ? runwayFlight.aircraftNameBn
                                        : runwayFlight.aircraftNameEn}
                                    </div>
                                    <AirlineBrandName
                                      name={runwayFlight.airlineNameEn}
                                      flightCode={runwayFlight.flightCode}
                                      size="xs"
                                    />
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

                                    const standRwyProgress =
                                      occupyingFlight &&
                                      occupyingFlight.handlingStatus === 'runway_landing' &&
                                      occupyingFlight.runwayStartedAt &&
                                      occupyingFlight.runwayEndsAt &&
                                      occupyingFlight.runwayEndsAt >
                                        occupyingFlight.runwayStartedAt
                                        ? Math.max(
                                            0,
                                            Math.min(
                                              100,
                                              ((now - occupyingFlight.runwayStartedAt) /
                                                (occupyingFlight.runwayEndsAt -
                                                  occupyingFlight.runwayStartedAt)) *
                                                100
                                            )
                                          )
                                        : 0;
                                    const standRwyRemSec =
                                      occupyingFlight &&
                                      occupyingFlight.handlingStatus === 'runway_landing' &&
                                      occupyingFlight.runwayEndsAt
                                        ? Math.max(
                                            0,
                                            Math.ceil(
                                              (occupyingFlight.runwayEndsAt - now) / 1000
                                            )
                                          )
                                        : 0;
                                    const isStandHandling =
                                      occupyingFlight?.handlingStatus === 'handling';
                                    const isStandLanding =
                                      occupyingFlight?.handlingStatus === 'runway_landing';
                                    const isStandQueued =
                                      occupyingFlight?.handlingStatus === 'queued';
                                    const standHandlingTimer =
                                      isStandHandling && occupyingFlight?.handlingEndsAt
                                        ? formatHandlingCountdown(
                                            occupyingFlight.handlingEndsAt,
                                            now
                                          )
                                        : null;
                                    const standHandlingPct = isStandHandling
                                      ? getHandlingProgressPct(
                                          occupyingFlight?.handlingStartedAt,
                                          occupyingFlight?.handlingEndsAt,
                                          now
                                        )
                                      : 0;
                                    const standBreakdown =
                                      isStandHandling && occupyingFlight
                                        ? computeHandlingStepBreakdown(
                                            activeAp,
                                            occupyingFlight,
                                            MS_PER_GAME_MINUTE,
                                            now
                                          )
                                        : null;
                                    const standDispatchBlock = isStandQueued
                                      ? getFlightBlockReason(occupyingFlight)
                                      : null;

                                    return (
                                      <div
                                        key={`stand-${standNum}`}
                                        onClick={() => {
                                          if (isFree) {
                                            setSelectedGateId((prev) =>
                                              prev === ownedGate.id ? null : ownedGate.id
                                            );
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
                                            }
                                          }
                                        }}
                                        className="w-full shrink-0 snap-center snap-always overflow-hidden px-2.5 py-2 transition-all text-center flex flex-col items-center justify-between gap-2 cursor-pointer"
                                      >
                                        {occupyingFlight ? (
                                          <div className="w-full max-w-[260px] rounded-2xl bg-[#1C2430] border border-[#F7CA44]/40 p-2.5 text-left text-white shadow-md space-y-2">
                                            <div className="flex items-center justify-between gap-1.5">
                                              <div className="min-w-0 flex items-center gap-1.5 font-mono text-xs font-extrabold truncate">
                                                <span className="text-white">
                                                  {occupyingFlight.aircraftCode}
                                                </span>
                                                <span className="text-[#F7CA44]">
                                                  {occupyingFlight.originIata}→
                                                  {occupyingFlight.destinationIata}
                                                </span>
                                              </div>
                                              <span className="font-mono text-[11px] font-extrabold text-[#34D399] tabular-nums shrink-0">
                                                +{formatCurrency(occupyingFlight.netIncome)}
                                              </span>
                                            </div>
                                            <AirlineBrandName
                                              name={occupyingFlight.airlineNameEn}
                                              flightCode={occupyingFlight.flightCode}
                                              size="xs"
                                            />

                                            <div className="flex items-center justify-between gap-1.5">
                                              <div className="flex items-center gap-1.5">
                                                <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-white text-[#1D2634] font-mono text-[10px] font-black leading-none shrink-0">
                                                  {occupyingFlight.category}
                                                </span>
                                                  {occupyingFlight.role === 'cargo' ||
                                                  occupyingFlight.passengers === 0 ? (
                                                    <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-white/90">
                                                      <Package className="h-3 w-3 text-white/75" />
                                                      {occupyingFlight.cargoTons}T
                                                    </span>
                                                  ) : (
                                                    <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-white/90">
                                                      <Users className="h-3 w-3 text-white/75" />
                                                      PAX-{occupyingFlight.passengers}
                                                    </span>
                                                  )}
                                                  {(() => {
                                                    const cKey =
                                                      occupyingFlight.contractKey ??
                                                      getFlightContractKey(
                                                        occupyingFlight.airlineNameEn,
                                                        occupyingFlight.aircraftCode
                                                      );
                                                    const cp = getAirportContractProgress(
                                                      activeAp,
                                                      cKey
                                                    );
                                                    return (
                                                      <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-[#F7CA44] tabular-nums">
                                                        T{cp.tier}·{cp.cycles}/{CONTRACT_CYCLES_PER_TIER}
                                                      </span>
                                                    );
                                                  })()}
                                                </div>

                                              {isStandLanding ? (
                                                <span className="inline-flex items-center gap-1 rounded-md bg-[#F7CA44]/20 px-1.5 py-0.5 font-mono text-[11px] font-extrabold text-[#F7CA44] tabular-nums">
                                                  <PlaneLanding className="h-3 w-3" />
                                                  {standRwyRemSec}s
                                                </span>
                                              ) : isStandHandling ? (
                                                <span className="inline-flex items-center gap-1 rounded-md bg-[#169C5E]/25 px-1.5 py-0.5 font-mono text-[11px] font-extrabold text-[#34D399] tabular-nums">
                                                  <Clock className="h-3 w-3" />
                                                  {standHandlingTimer}
                                                </span>
                                              ) : (
                                                <span className="rounded-md bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-extrabold text-sky-300">
                                                  {language === 'bn'
                                                    ? 'পার্কড'
                                                    : 'Parked'}
                                                </span>
                                              )}
                                            </div>

                                            {isStandLanding ? (
                                              <div className="pt-1">
                                                <div className="relative h-7 w-full flex items-center">
                                                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                                                    <div
                                                      style={{
                                                        width: `${standRwyProgress.toFixed(2)}%`,
                                                      }}
                                                      className="h-full rounded-full bg-[#F7CA44]"
                                                    />
                                                  </div>
                                                  <span
                                                    style={{
                                                      left: `calc((100% - 22px) * ${(standRwyProgress / 100).toFixed(4)})`,
                                                    }}
                                                    className="pointer-events-none absolute top-1/2 -translate-y-1/2 inline-flex h-[22px] w-[22px] items-center justify-center rounded-full bg-[#1C2430] ring-2 ring-[#F7CA44] text-[#F7CA44] shadow-md"
                                                  >
                                                    <Plane className="h-3.5 w-3.5 rotate-45 fill-current" />
                                                  </span>
                                                </div>
                                              </div>
                                            ) : isStandHandling ? (
                                              <div className="space-y-2 pt-0.5">
                                                {standBreakdown && (
                                                  <div className="grid grid-cols-3 gap-1.5">
                                                    {standBreakdown.steps.map((st) => {
                                                      const stepDone = st.status === 'done';
                                                      const stepActive = st.status === 'active';
                                                      return (
                                                        <div
                                                          key={st.id}
                                                          title={
                                                            language === 'bn'
                                                              ? st.labelBn
                                                              : st.labelEn
                                                          }
                                                          className={`relative rounded-xl border px-1.5 py-2 flex flex-col items-center justify-center text-center gap-1 transition-colors ${
                                                            stepDone
                                                              ? 'bg-[#169C5E]/20 border-[#34D399]/50 text-[#34D399]'
                                                              : stepActive
                                                                ? 'bg-[#D97706]/25 border-[#F7CA44] text-[#F7CA44]'
                                                                : 'bg-[#151C26] border-white/10 text-white/55'
                                                          }`}
                                                        >
                                                          <div className="flex items-center justify-center">
                                                            {renderHandlingStepIcon(st.id)}
                                                          </div>
                                                          <span className="font-mono text-[10px] font-extrabold tabular-nums leading-none">
                                                            {stepDone
                                                              ? formatSecondsClock(st.durationSec)
                                                              : formatSecondsClock(st.remainingSec)}
                                                          </span>
                                                          {stepDone && (
                                                            <Check className="absolute top-1 right-1 h-2.5 w-2.5 text-[#34D399]" />
                                                          )}
                                                        </div>
                                                      );
                                                    })}
                                                  </div>
                                                )}
                                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                                                  <div
                                                    style={{
                                                      width: `${standHandlingPct.toFixed(2)}%`,
                                                    }}
                                                    className="h-full rounded-full bg-[#34D399]"
                                                  />
                                                </div>
                                              </div>
                                            ) : (
                                              <button
                                                type="button"
                                                disabled={standDispatchBlock !== null}
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  onDispatchFlight(occupyingFlight.id);
                                                }}
                                                className={`w-full rounded-xl px-2 py-1.5 text-[11px] font-extrabold transition-colors ${
                                                  standDispatchBlock === null
                                                    ? 'bg-[#169C5E] hover:bg-[#138550] text-white'
                                                    : 'bg-white/10 text-white/55 cursor-not-allowed'
                                                }`}
                                              >
                                                {standDispatchBlock ??
                                                  (language === 'bn'
                                                    ? `হ্যান্ডলিং শুরু (-${formatCurrency(occupyingFlight.serviceCost)})`
                                                    : `Start Handling (-${formatCurrency(occupyingFlight.serviceCost)})`)}
                                              </button>
                                            )}
                                          </div>
                                        ) : (
                                          <AirportStandIllustration
                                            occupied={false}
                                            selected={isChosenStand}
                                            className="h-24 w-full max-w-[192px] mx-auto"
                                          />
                                        )}

                                        <div className="flex items-center justify-center pt-0.5">
                                          <span
                                            className={`font-mono text-sm font-extrabold tracking-tight transition-colors ${
                                              isChosenStand
                                                ? 'rounded-lg bg-[#169C5E] px-2.5 py-0.5 text-white shadow-sm'
                                                : occupyingFlight
                                                  ? 'rounded-lg bg-[#26201C] px-3 py-0.5 text-[#F7CA44] shadow-sm'
                                                  : 'text-[#26201C]'
                                            }`}
                                          >
                                            G{ownedGate.number}-{ownedGate.category}
                                          </span>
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
                                        className="h-24 w-full max-w-[192px] mx-auto"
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
                    {waitingTakeoffFlights.map((flt) => {
                      const cKey =
                        flt.contractKey ??
                        getFlightContractKey(flt.airlineNameEn, flt.aircraftCode);
                      const cp = getAirportContractProgress(activeAp, cKey);
                      const xpCalc = computeFlightXpBreakdown(
                        cp.tier,
                        flt.category,
                        Boolean(flt.isUniqueArrival)
                      );
                      const isTenth = cp.cycles + 1 >= CONTRACT_CYCLES_PER_TIER;
                      const expectedXp =
                        xpCalc.perFlightXp +
                        (isTenth ? xpCalc.tierCompletionBonusXp : 0) +
                        xpCalc.uniqueBonusXp;
                      const onTimeRemainingSec =
                        typeof flt.scheduledDepartureAt === 'number'
                          ? Math.ceil((flt.scheduledDepartureAt - now) / 1000)
                          : null;
                      const isOnTime =
                        onTimeRemainingSec === null || onTimeRemainingSec >= 0;

                      return (
                        <div
                          key={flt.id}
                          onClick={() => {
                            if (isAnyRunwayFree) {
                              onTakeoffFlight(flt.id);
                            }
                          }}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              if (isAnyRunwayFree) {
                                onTakeoffFlight(flt.id);
                              }
                            }
                          }}
                          className={`rounded-[22px] bg-[#1E2736] border px-3.5 py-2.5 flex flex-col gap-1.5 cursor-pointer hover:bg-[#253042] transition-colors text-white ${
                            flt.isUniqueArrival
                              ? 'border-[#F7CA44]'
                              : 'border-[#169C5E]/60'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-center leading-tight">
                            <AirlineBrandName
                              name={flt.airlineNameEn}
                              flightCode={flt.flightCode}
                              size="md"
                            />
                            <span className="font-mono text-[13px] sm:text-sm font-black text-white">
                              {flt.aircraftCode}
                            </span>
                            <span className="font-mono text-[13px] sm:text-sm font-extrabold text-[#34D399]">
                              {flt.destinationIata} → {flt.originIata}
                            </span>
                            {flt.isUniqueArrival && (
                              <span className="inline-flex items-center gap-0.5 rounded-md bg-[#F7CA44] px-1.5 py-0.5 text-[10px] font-black text-[#1D2634]">
                                ★ {language === 'bn' ? 'ইউনিক' : 'UNIQUE'}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center justify-between gap-2.5 sm:gap-3">
                            <div className="h-14 w-[84px] sm:h-16 sm:w-[96px] shrink-0 flex items-center justify-center">
                              <AircraftSilhouetteBadge
                                role={flt.role}
                                code={flt.aircraftCode}
                                className="h-full w-full drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]"
                              />
                            </div>

                            <div className="min-w-0 flex-1 flex flex-col items-center justify-center gap-1.5">
                              <div className="flex items-center justify-center gap-1.5">
                                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-white text-[#1D2634] font-mono text-xs font-black leading-none shrink-0">
                                  {flt.category}
                                </span>
                                {flt.role === 'cargo' || flt.passengers === 0 ? (
                                  <>
                                    <Package className="h-4 w-4 text-white/90" />
                                    <span className="font-mono text-[13px] font-extrabold text-white tabular-nums">
                                      {flt.cargoTons}T
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <Users className="h-4 w-4 text-white/90" />
                                    <span className="font-mono text-[13px] font-extrabold text-white tabular-nums">
                                      PAX-{flt.passengers}
                                    </span>
                                  </>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center justify-center gap-1.5">
                                <span className="rounded-lg bg-[#2C3648] px-2.5 py-0.5 font-mono text-[11px] font-extrabold text-[#F7CA44] tabular-nums">
                                  T{cp.tier} · {cp.cycles}/{CONTRACT_CYCLES_PER_TIER}
                                </span>
                                <span className="font-mono text-[11px] font-extrabold text-[#34D399] tabular-nums">
                                  +{formatCurrency(flt.grossPayout)}
                                </span>
                                {isOnTime ? (
                                  <span className="rounded-md bg-[#169C5E]/25 px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-[#34D399] tabular-nums">
                                    +{expectedXp} XP
                                    {onTimeRemainingSec !== null
                                      ? ` · ${onTimeRemainingSec}s`
                                      : ''}
                                  </span>
                                ) : (
                                  <span className="rounded-md bg-[#DC2626]/25 px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-[#FCA5A5]">
                                    {language === 'bn' ? 'বিলম্বিত' : 'Delayed'}
                                  </span>
                                )}
                              </div>
                            </div>

                            <button
                              type="button"
                              aria-label="Takeoff"
                              disabled={!isAnyRunwayFree}
                              onClick={(e) => {
                                e.stopPropagation();
                                onTakeoffFlight(flt.id);
                              }}
                              className={`inline-flex h-12 w-14 sm:h-[52px] sm:w-[60px] items-center justify-center rounded-2xl shrink-0 transition-colors ${
                                isAnyRunwayFree
                                  ? 'bg-[#169C5E] hover:bg-[#138550] text-white shadow-sm'
                                  : 'bg-[#333E52] text-white/60 cursor-not-allowed'
                              }`}
                            >
                              {isAnyRunwayFree ? (
                                <PlaneTakeoff className="h-6 w-6" />
                              ) : (
                                <Clock className="h-5 w-5" />
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}

                    {waitingLandingFlights.map((flt) => {
                      const landState = getLandingBlockState(flt);
                      const cKey =
                        flt.contractKey ??
                        getFlightContractKey(flt.airlineNameEn, flt.aircraftCode);
                      const cp = getAirportContractProgress(activeAp, cKey);

                      return (
                        <div
                          key={flt.id}
                          onClick={() => {
                            if (landState === null) {
                              onLandFlight(flt.id, selectedGateId ?? undefined);
                            }
                          }}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              if (landState === null) {
                                onLandFlight(flt.id, selectedGateId ?? undefined);
                              }
                            }
                          }}
                          className={`rounded-[22px] bg-[#1E2736] border px-3.5 py-2.5 flex flex-col gap-1.5 cursor-pointer transition-colors text-white ${
                            flt.isUniqueArrival
                              ? 'border-[#F7CA44] ring-1 ring-[#F7CA44]/40 hover:bg-[#253042]'
                              : landState === null
                                ? 'border-[#F7CA44]/40 hover:bg-[#253042]'
                                : 'border-white/10 hover:bg-[#253042]'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-center leading-tight">
                            <AirlineBrandName
                              name={flt.airlineNameEn}
                              flightCode={flt.flightCode}
                              size="md"
                            />
                            <span className="font-mono text-[13px] sm:text-sm font-black text-white">
                              {flt.aircraftCode}
                            </span>
                            <span className="font-mono text-[13px] sm:text-sm font-extrabold text-[#F7CA44]">
                              {flt.originIata} → {flt.destinationIata}
                            </span>
                            {flt.isUniqueArrival && (
                              <span className="inline-flex items-center gap-0.5 rounded-md bg-[#F7CA44] px-1.5 py-0.5 text-[10px] font-black text-[#1D2634]">
                                ★ {language === 'bn' ? 'ইউনিক' : 'UNIQUE'}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center justify-between gap-2.5 sm:gap-3">
                            <div className="h-14 w-[84px] sm:h-16 sm:w-[96px] shrink-0 flex items-center justify-center">
                              <AircraftSilhouetteBadge
                                role={flt.role}
                                code={flt.aircraftCode}
                                className="h-full w-full drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]"
                              />
                            </div>

                            <div className="min-w-0 flex-1 flex flex-col items-center justify-center gap-1.5">
                              <div className="flex items-center justify-center gap-1.5">
                                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-white text-[#1D2634] font-mono text-xs font-black leading-none shrink-0">
                                  {flt.category}
                                </span>
                                {flt.role === 'cargo' || flt.passengers === 0 ? (
                                  <>
                                    <Package className="h-4 w-4 text-white/90" />
                                    <span className="font-mono text-[13px] font-extrabold text-white tabular-nums">
                                      {flt.cargoTons}T
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <Users className="h-4 w-4 text-white/90" />
                                    <span className="font-mono text-[13px] font-extrabold text-white tabular-nums">
                                      PAX-{flt.passengers}
                                    </span>
                                  </>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center justify-center gap-1.5">
                                <span className="rounded-lg bg-[#2C3648] px-2.5 py-0.5 font-mono text-[11px] font-extrabold text-[#F7CA44] tabular-nums">
                                  T{cp.tier} · {cp.cycles}/{CONTRACT_CYCLES_PER_TIER}
                                </span>
                                {flt.isUniqueArrival && (
                                  <span className="font-mono text-[11px] font-extrabold text-[#34D399] tabular-nums">
                                    +{formatCurrency(flt.grossPayout)}
                                  </span>
                                )}
                              </div>
                            </div>

                            <button
                              type="button"
                              aria-label="Land"
                              disabled={landState !== null}
                              onClick={(e) => {
                                e.stopPropagation();
                                onLandFlight(flt.id, selectedGateId ?? undefined);
                              }}
                              className={`inline-flex h-12 min-w-[3.5rem] sm:h-[52px] sm:min-w-[3.75rem] px-2.5 items-center justify-center gap-1 rounded-2xl shrink-0 transition-colors ${
                                landState === null
                                  ? 'bg-[#F7CA44] hover:bg-[#EBBF36] text-[#1D2634] shadow-sm'
                                  : 'bg-[#333E52] text-white/65 cursor-not-allowed'
                              }`}
                            >
                              {landState === null ? (
                                <PlaneLanding className="h-6 w-6" />
                              ) : landState === 'need_category' ? (
                                <>
                                  <Lock className="h-4 w-4" />
                                  <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-white/85 text-[#1D2634] font-mono text-[10px] font-black leading-none">
                                    {flt.category}
                                  </span>
                                </>
                              ) : (
                                <Clock className="h-5 w-5" />
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

              </div>
          </div>
        )}
      </section>
    </div>
  );
};
