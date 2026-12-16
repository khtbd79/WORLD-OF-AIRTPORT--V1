import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  DoorOpen,
  Globe2,
  Package,
  Plane,
  PlaneLanding,
  Sparkles,
  Star,
  Users,
  Zap,
} from 'lucide-react';
import { getWorldAirportDef } from '../../data/airports';
import { getT } from '../../data/i18n';
import {
  computeAirportShiftPassiveIncome,
  computeAirportShiftUpkeep,
  getAirportFlightBonusMultiplier,
  getAirportGatesCount,
} from '../../engine/finance';
import { getNextAffordableAirport } from '../../engine/gameEngine';
import { formatCurrency } from '../../engine/prng';
import { AirportStarTier, GameState, LanguageCode, NavSection } from '../../types/game';
import {
  AircraftSilhouetteBadge,
  AirportHubIllustration,
} from '../common/AviationVisuals';

interface DashboardViewProps {
  game: GameState;
  language: LanguageCode;
  onServiceFlight: (flightId: string) => void;
  onServiceAllFlights: () => void;
  onNextShift: () => void;
  onSwitchAirport: (airportId: string) => void;
  onUpgradeAirportStar: (airportId: string) => void;
  onExpandGates: (airportId: string) => void;
  onNavigate: (tab: NavSection) => void;
}

const StarTierIcons: React.FC<{ tier: AirportStarTier }> = ({ tier }) => (
  <span className="inline-flex items-center gap-0.5" aria-hidden="true">
    {Array.from({ length: tier }).map((_, idx) => (
      <Star key={idx} className="h-4 w-4 fill-[#F59E0B] text-[#D97706]" />
    ))}
  </span>
);

export const DashboardView: React.FC<DashboardViewProps> = ({
  game,
  language,
  onServiceFlight,
  onServiceAllFlights,
  onNextShift,
  onSwitchAirport,
  onUpgradeAirportStar,
  onExpandGates,
  onNavigate,
}) => {
  const t = getT(language);
  const activeAp =
    game.airports.find((a) => a.id === game.activeAirportId) ?? game.airports[0];
  const def = getWorldAirportDef(activeAp.id);

  const gatesCount = getAirportGatesCount(activeAp);
  const gateExpandCost = Math.round(3200 * activeAp.gatesLevel * activeAp.starTier);
  const passiveIncome = computeAirportShiftPassiveIncome(activeAp);
  const upkeep = computeAirportShiftUpkeep(activeAp);
  const flightBonusPct = Math.round(
    (getAirportFlightBonusMultiplier(activeAp) - 1) * 100
  );

  const nextStarCost =
    activeAp.starTier === 1
      ? def.tier2UpgradeCost
      : activeAp.starTier === 2
        ? def.tier3UpgradeCost
        : null;

  const handledSet = new Set(game.handledFlightIdsThisShift);
  const remainingFlights = game.incomingFlights.filter((f) => !handledSet.has(f.id));
  const nextWorldAirport = getNextAffordableAirport(game);

  const [selectedFlightId, setSelectedFlightId] = useState<string | null>(
    remainingFlights[0]?.id ?? game.incomingFlights[0]?.id ?? null
  );

  useEffect(() => {
    const stillExists = game.incomingFlights.some((f) => f.id === selectedFlightId);
    if (!stillExists || (selectedFlightId && handledSet.has(selectedFlightId))) {
      setSelectedFlightId(
        remainingFlights[0]?.id ?? game.incomingFlights[0]?.id ?? null
      );
    }
  }, [game.incomingFlights, game.handledFlightIdsThisShift]);

  const selectedFlight =
    game.incomingFlights.find((f) => f.id === selectedFlightId) ??
    remainingFlights[0] ??
    game.incomingFlights[0] ??
    null;

  const selectedIdx = selectedFlight
    ? game.incomingFlights.findIndex((f) => f.id === selectedFlight.id)
    : -1;

  return (
    <div className="space-y-6">
      {/* Operating Airport Clay Hub Card */}
      <section className="rounded-[28px] bg-gradient-to-b from-[#FAF0DE] via-[#FAF0DE] to-[#F7EEBE] p-5 sm:p-6 text-[#26201C] shadow-xl">
        <div className="flex flex-col md:flex-row items-center gap-6">
          <div className="flex flex-col items-center text-center shrink-0">
            <h2 className="font-display text-2xl font-extrabold text-[#26201C] leading-tight">
              {language === 'bn' ? def.nameBn : def.nameEn} ({activeAp.iata})
            </h2>
            <div className="mt-1 inline-flex items-center gap-1.5 text-xs font-bold text-[#5E544C]">
              <StarTierIcons tier={activeAp.starTier} />
              <span>{t.starShort[activeAp.starTier]}</span>
            </div>
            <AirportHubIllustration
              iata={activeAp.iata}
              accentColor={def.accentColor}
              unlocked
              className="mt-1 h-48 w-48 sm:h-52 sm:w-52"
            />
          </div>

          <div className="flex-1 w-full min-w-0 space-y-4">
            {game.airports.length > 1 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-semibold text-[#665B53] mr-1">
                  {t.tower.switchAirport}:
                </span>
                {game.airports.map((ap) => (
                  <button
                    key={ap.id}
                    type="button"
                    onClick={() => onSwitchAirport(ap.id)}
                    className={`rounded-xl px-3 py-1.5 font-mono text-xs font-bold transition-colors ${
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
              <div className="rounded-2xl bg-[#EFE0CF]/85 p-3">
                <div className="text-[11px] font-semibold text-[#665B53]">
                  {t.tower.gatesLabel}
                </div>
                <div className="mt-0.5 font-mono text-base font-bold tabular-nums text-[#26201C]">
                  {gatesCount}
                </div>
              </div>
              <div className="rounded-2xl bg-[#EFE0CF]/85 p-3">
                <div className="text-[11px] font-semibold text-[#665B53]">
                  {t.airports.passiveBase}
                </div>
                <div className="mt-0.5 font-mono text-base font-bold tabular-nums text-[#169C5E]">
                  +{formatCurrency(passiveIncome)}
                </div>
              </div>
              <div className="rounded-2xl bg-[#EFE0CF]/85 p-3">
                <div className="text-[11px] font-semibold text-[#665B53]">
                  {t.facilities.flightBonus}
                </div>
                <div className="mt-0.5 font-mono text-base font-bold tabular-nums text-[#26201C]">
                  +{flightBonusPct}%
                </div>
              </div>
              <div className="rounded-2xl bg-[#EFE0CF]/85 p-3">
                <div className="text-[11px] font-semibold text-[#665B53]">
                  {t.fleet.upkeep}
                </div>
                <div className="mt-0.5 font-mono text-base font-bold tabular-nums text-[#DC2626]">
                  -{formatCurrency(upkeep)}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {nextStarCost !== null ? (
                <button
                  type="button"
                  disabled={game.cash < nextStarCost}
                  onClick={() => onUpgradeAirportStar(activeAp.id)}
                  className={`inline-flex min-h-[46px] items-center gap-2 rounded-2xl px-4 py-2.5 text-xs sm:text-sm font-bold transition-all ${
                    game.cash >= nextStarCost
                      ? 'bg-[#F7CA44] hover:bg-[#EBBF36] text-[#26201C] shadow-sm'
                      : 'bg-[#E5D5C3]/80 text-[#807368] cursor-not-allowed'
                  }`}
                >
                  <Sparkles className="h-4 w-4 shrink-0" />
                  <span>
                    {activeAp.starTier === 1
                      ? t.tower.upgradeTo2Star
                      : t.tower.upgradeTo3Star}
                  </span>
                  <span className="font-mono tabular-nums">
                    ({formatCurrency(nextStarCost)})
                  </span>
                </button>
              ) : (
                <div className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-[#DCFCE7] px-4 py-2 text-xs sm:text-sm font-bold text-[#166534]">
                  <CheckCircle2 className="h-4 w-4" />
                  {t.tower.maxTierReached}
                </div>
              )}

              {activeAp.gatesLevel < 6 && (
                <button
                  type="button"
                  disabled={game.cash < gateExpandCost}
                  onClick={() => onExpandGates(activeAp.id)}
                  className={`inline-flex min-h-[46px] items-center gap-2 rounded-2xl px-4 py-2.5 text-xs sm:text-sm font-bold transition-all ${
                    game.cash >= gateExpandCost
                      ? 'bg-[#26201C] hover:bg-[#3A312B] text-white'
                      : 'bg-[#E5D5C3]/80 text-[#807368] cursor-not-allowed'
                  }`}
                >
                  <DoorOpen className="h-4 w-4 shrink-0" />
                  <span>{t.tower.expandGates} (+2)</span>
                  <span className="font-mono tabular-nums">
                    {formatCurrency(gateExpandCost)}
                  </span>
                </button>
              )}
            </div>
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
              <div className="text-xs font-bold uppercase tracking-wider text-white/85">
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

      {/* WoA-inspired Tactical Flight Dispatch & Apron Board */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-xl sm:text-2xl font-bold text-white">
              {t.tower.incomingTitle}{' '}
              <span className="font-mono text-base text-[#F7CA44] tabular-nums">
                ({remainingFlights.length}/{game.incomingFlights.length})
              </span>
            </h3>
            <p className="text-xs sm:text-sm text-white/70">{t.tower.incomingSubtitle}</p>
          </div>

          {remainingFlights.length > 0 && (
            <button
              type="button"
              onClick={onServiceAllFlights}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-[#F7CA44] hover:bg-[#EBBF36] px-4 py-2.5 text-sm font-bold text-[#26201C] shadow-md shrink-0 transition-colors"
            >
              <Zap className="h-4 w-4" />
              {t.tower.serviceAllBtn}
            </button>
          )}
        </div>

        {remainingFlights.length === 0 ? (
          <div className="rounded-[28px] bg-gradient-to-b from-[#FAF0DE] via-[#FAF0DE] to-[#F7EEBE] p-6 sm:p-7 text-center text-[#26201C] shadow-lg space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#DCFCE7] text-[#169C5E]">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <div>
              <h4 className="font-display text-xl font-bold">{t.tower.shiftDoneTitle}</h4>
              <p className="mt-1 text-sm text-[#5E544C] max-w-md mx-auto">
                {t.tower.shiftDoneDesc}
              </p>
            </div>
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
            {/* Left/Center: Tactical Blueprint Stand Map + Selected Flight Inspector */}
            <div className="lg:col-span-7 space-y-4">
              {/* 2D Blueprint Tactical Stand & Runway Diagram */}
              <div className="rounded-3xl bg-[#1C2430] border border-white/10 p-4 space-y-3 shadow-lg">
                <div className="flex items-center justify-between text-xs font-mono text-white/70">
                  <span>RWY {activeAp.iata}-01</span>
                  <span>
                    {language === 'bn' ? 'অ্যাপ্রন ও স্ট্যান্ড' : 'Apron & Stands'} (
                    {game.incomingFlights.length})
                  </span>
                </div>

                {/* Runway Strip */}
                <div className="relative h-10 rounded-xl bg-[#111720] border border-white/10 flex items-center justify-between px-4 overflow-hidden">
                  <span className="font-mono text-[11px] font-bold text-white/40">14</span>
                  <div className="flex-1 mx-4 border-t-2 border-dashed border-[#F7CA44]/45" />
                  {selectedFlight && !handledSet.has(selectedFlight.id) && (
                    <Plane className="h-5 w-5 text-sky-400 mx-2 shrink-0" />
                  )}
                  <span className="font-mono text-[11px] font-bold text-white/40">32</span>
                </div>

                {/* Interactive Parking Stands */}
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {game.incomingFlights.map((flt, idx) => {
                    const isDone = handledSet.has(flt.id);
                    const isSelected = selectedFlight?.id === flt.id;
                    return (
                      <button
                        key={flt.id}
                        type="button"
                        onClick={() => setSelectedFlightId(flt.id)}
                        className={`rounded-2xl p-2.5 text-left transition-all border ${
                          isSelected
                            ? 'bg-[#283446] border-[#F7CA44] ring-1 ring-[#F7CA44]/40'
                            : isDone
                              ? 'bg-[#141A23] border-white/5 opacity-55'
                              : 'bg-[#171F2B] border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[10px] text-white/55">
                            S{idx + 1}
                          </span>
                          {isDone ? (
                            <Check className="h-3.5 w-3.5 text-[#34D399]" />
                          ) : (
                            <Plane
                              className={`h-3.5 w-3.5 ${
                                flt.isOwnFleet ? 'text-[#34D399]' : 'text-[#F7CA44]'
                              }`}
                            />
                          )}
                        </div>
                        <div className="mt-1 font-mono text-xs font-bold text-white truncate">
                          {flt.flightCode}
                        </div>
                        <div className="font-mono text-[10px] text-white/65 truncate">
                          {flt.aircraftCode}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* WoA-inspired Selected Flight Inspector Card */}
              {selectedFlight && (
                <article className="rounded-[26px] bg-gradient-to-b from-[#FAF0DE] via-[#FAF0DE] to-[#F7EEBE] p-5 text-[#26201C] shadow-xl space-y-4">
                  <div className="flex items-center justify-between gap-3 border-b border-[#DFCEBC] pb-3">
                    <div>
                      <div className="font-mono text-sm font-extrabold text-[#26201C]">
                        {selectedFlight.flightCode} · {selectedFlight.originIata} →{' '}
                        {selectedFlight.destinationIata}
                      </div>
                      <div className="text-xs font-semibold text-[#5E544C]">
                        {language === 'bn'
                          ? selectedFlight.airlineNameBn
                          : selectedFlight.airlineNameEn}{' '}
                        · {selectedFlight.aircraftCode}
                      </div>
                    </div>
                    <span
                      className={`rounded-xl px-2.5 py-1 text-xs font-bold ${
                        selectedFlight.isOwnFleet
                          ? 'bg-[#DCFCE7] text-[#166534]'
                          : 'bg-[#EFE0CF] text-[#5E544C]'
                      }`}
                    >
                      {selectedFlight.isOwnFleet ? t.tower.ownPlaneTag : t.tower.visitingTag}
                    </span>
                  </div>

                  <div className="flex items-center gap-4">
                    <AircraftSilhouetteBadge
                      role={selectedFlight.role}
                      code={selectedFlight.aircraftCode}
                      className="h-28 w-28 shrink-0"
                    />

                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="font-display text-lg font-extrabold leading-snug">
                        {language === 'bn'
                          ? selectedFlight.aircraftNameBn
                          : selectedFlight.aircraftNameEn}
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="rounded-xl bg-[#EFE0CF]/85 p-2">
                          <div className="text-[10px] text-[#665B53]">
                            {language === 'bn' ? 'স্ট্যান্ড' : 'Stand'}
                          </div>
                          <div className="font-mono font-bold">
                            #{selectedIdx >= 0 ? selectedIdx + 1 : 1}
                          </div>
                        </div>
                        <div className="rounded-xl bg-[#EFE0CF]/85 p-2">
                          <div className="text-[10px] text-[#665B53]">{t.tower.netEarn}</div>
                          <div className="font-mono font-extrabold text-[#169C5E] tabular-nums">
                            +{formatCurrency(selectedFlight.netIncome)}
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-[#5E544C]">
                        {selectedFlight.passengers > 0 && (
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                            <Users className="h-3.5 w-3.5" />
                            {selectedFlight.passengers} {t.tower.passengers}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                          <Package className="h-3.5 w-3.5" />
                          {selectedFlight.cargoTons} {t.tower.tons}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-1">
                    {handledSet.has(selectedFlight.id) ? (
                      <div className="w-full inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-[#DCFCE7] text-sm font-bold text-[#166534]">
                        <CheckCircle2 className="h-4 w-4" />
                        {language === 'bn' ? 'সার্ভিস সম্পন্ন' : 'Serviced'}
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={game.cash < selectedFlight.serviceCost}
                        onClick={() => onServiceFlight(selectedFlight.id)}
                        className={`w-full inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-bold transition-colors ${
                          game.cash >= selectedFlight.serviceCost
                            ? 'bg-[#26201C] hover:bg-[#3A312B] text-white'
                            : 'bg-[#E5D5C3] text-[#807368] cursor-not-allowed'
                        }`}
                      >
                        <PlaneLanding className="h-4 w-4" />
                        <span>
                          {t.tower.serviceFlightBtn} (+
                          {formatCurrency(selectedFlight.netIncome)})
                        </span>
                      </button>
                    )}
                  </div>
                </article>
              )}
            </div>

            {/* Right Column: WoA-style Vertical Live Flight Queue Strips */}
            <div className="lg:col-span-5 space-y-2">
              {game.incomingFlights.map((flight) => {
                const isDone = handledSet.has(flight.id);
                const isSelected = selectedFlight?.id === flight.id;
                const canAffordService = game.cash >= flight.serviceCost;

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
                    className={`rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2.5 border cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-[#263142] border-[#F7CA44]'
                        : isDone
                          ? 'bg-[#18202B]/70 border-white/5 opacity-60'
                          : 'bg-[#1D2634] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2 w-2 rounded-full shrink-0 ${
                            isDone
                              ? 'bg-[#34D399]'
                              : flight.isOwnFleet
                                ? 'bg-sky-400'
                                : 'bg-[#F7CA44]'
                          }`}
                        />
                        <span className="font-mono text-xs font-extrabold text-white">
                          {flight.flightCode}
                        </span>
                        <span className="font-mono text-[11px] text-white/65">
                          {flight.aircraftCode}
                        </span>
                        <span className="font-mono text-[11px] font-bold text-sky-300">
                          {flight.originIata}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-white/70 truncate pl-4">
                        {language === 'bn' ? flight.airlineNameBn : flight.airlineNameEn}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-xs font-bold text-[#34D399] tabular-nums">
                        +{formatCurrency(flight.netIncome)}
                      </span>
                      {isDone ? (
                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#169C5E]/20 text-[#34D399]">
                          <Check className="h-4 w-4" />
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={!canAffordService}
                          onClick={(e) => {
                            e.stopPropagation();
                            onServiceFlight(flight.id);
                          }}
                          className={`min-h-[34px] rounded-xl px-2.5 py-1 text-[11px] font-bold transition-colors ${
                            canAffordService
                              ? 'bg-[#F7CA44] hover:bg-[#EBBF36] text-[#26201C]'
                              : 'bg-white/10 text-white/40 cursor-not-allowed'
                          }`}
                        >
                          {language === 'bn' ? 'সার্ভিস' : 'Handle'}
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
