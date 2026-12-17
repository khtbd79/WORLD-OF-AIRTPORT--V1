import React, { useState } from 'react';
import { ArrowUpCircle, Plane, ShoppingBag, Star, Trash2 } from 'lucide-react';
import { getGroundEquipmentDef, getWorldAirportDef } from '../../data/airports';
import { AIRCRAFT_CATALOG, getAircraftModel } from '../../data/fleet';
import { getT } from '../../data/i18n';
import {
  computeAircraftShiftIncome,
  computeAircraftShiftUpkeep,
  getAirportGatesCount,
} from '../../engine/finance';
import { formatCurrency } from '../../engine/prng';
import { GameState, LanguageCode } from '../../types/game';
import { AircraftSilhouetteBadge } from '../common/AviationVisuals';

interface FleetViewProps {
  game: GameState;
  language: LanguageCode;
  onBuyAircraft: (modelId: string, targetAirportId?: string) => void;
  onReassignAircraft: (planeId: string, airportId: string) => void;
  onUpgradeAircraft: (planeId: string) => void;
  onSellAircraft: (planeId: string) => void;
}

export const FleetView: React.FC<FleetViewProps> = ({
  game,
  language,
  onBuyAircraft,
  onReassignAircraft,
  onUpgradeAircraft,
  onSellAircraft,
}) => {
  const [tab, setTab] = useState<'owned' | 'buy'>(
    game.aircraft.length > 0 ? 'owned' : 'buy'
  );
  const [selectedTargets, setSelectedTargets] = useState<Record<string, string>>({});

  const t = getT(language);
  const totalGates = game.airports.reduce((sum, a) => sum + getAirportGatesCount(a), 0);
  const hasFreeGate = game.aircraft.length < totalGates;

  return (
    <div className="space-y-5">
      <div className="flex w-full flex-col items-stretch gap-3">
        <header className="w-full">
          <div className="flex w-full items-center justify-center rounded-2xl bg-[#252A36] border border-white/10 px-5 py-2.5 text-lg sm:text-xl font-extrabold text-white shadow-sm tabular-nums text-center">
            <span>{t.fleet.title}</span>
            <span className="text-white/60">-</span>
            <span className="text-[#F7CA44] font-mono">
              {t.tower.gatesLabel} {game.aircraft.length}/{totalGates}
            </span>
          </div>
        </header>

        {/* Tabs */}
        <div className="flex w-full items-center justify-center rounded-2xl bg-[#252A36] p-1.5 gap-1.5">
          <button
            type="button"
            onClick={() => setTab('owned')}
            className={`flex-1 inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap ${
              tab === 'owned'
                ? 'bg-[#F7CA44] text-[#26201C]'
                : 'text-white/80 hover:text-white'
            }`}
          >
            <Plane className="h-4 w-4 shrink-0" />
            <span>
              {t.fleet.ownedTab} ({game.aircraft.length})
            </span>
          </button>
          <button
            type="button"
            onClick={() => setTab('buy')}
            className={`flex-1 inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap ${
              tab === 'buy'
                ? 'bg-[#F7CA44] text-[#26201C]'
                : 'text-white/80 hover:text-white'
            }`}
          >
            <ShoppingBag className="h-4 w-4 shrink-0" />
            <span>{t.fleet.buyTab}</span>
          </button>
        </div>
      </div>

      {tab === 'owned' ? (
        game.aircraft.length === 0 ? (
          <div className="rounded-3xl bg-[#F6E7D7] p-8 text-center text-[#26201C] space-y-4">
            <p className="text-base font-medium text-[#5E544C]">{t.fleet.noPlanes}</p>
            <button
              type="button"
              onClick={() => setTab('buy')}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-[#F7CA44] hover:bg-[#EBBF36] px-5 py-2.5 text-sm font-bold text-[#26201C]"
            >
              <ShoppingBag className="h-4 w-4" />
              {t.fleet.buyTab}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {game.aircraft.map((plane) => {
              const model = getAircraftModel(plane.modelId);
              const shiftIncome = computeAircraftShiftIncome(game, plane);
              const upkeep = computeAircraftShiftUpkeep(plane);
              const netShift = shiftIncome - upkeep;
              const upgradeCost = Math.round(
                model.purchasePrice * 0.42 * plane.upgradeLevel
              );
              const eligibleAirports = game.airports.filter(
                (a) => a.starTier >= model.minAirportStar
              );

              return (
                <article
                  key={plane.id}
                  className="rounded-[28px] bg-gradient-to-b from-[#FDF2E2] to-[#F7EEBE] p-5 text-[#26201C] shadow-lg space-y-4"
                >
                  <div className="border-b border-[#DFCEBC]/80 pb-3 text-center">
                    <h3 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[#1E2736] leading-tight">
                      {model.nameEn}
                    </h3>
                    <div className="mt-0.5 font-mono text-xs sm:text-sm font-semibold text-[#5E544C]">
                      {plane.registration} {model.code}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 sm:gap-4">
                    <AircraftSilhouetteBadge
                      role={model.role}
                      code={model.code}
                      className="h-24 w-36 sm:h-28 sm:w-44 shrink-0"
                    />
                    <div className="flex-1 min-w-0 flex flex-col items-center justify-center text-center space-y-2">
                      <div className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[#1E2736] leading-none">
                        Cat {model.category}
                      </div>
                      <span className="inline-flex items-center rounded-full bg-[#EFE0CF] px-3.5 py-1 text-xs sm:text-sm font-bold text-[#26201C]">
                        {t.fleet.level} {plane.upgradeLevel}/3
                      </span>
                      <div className="text-xs sm:text-sm text-[#5E544C] font-semibold tabular-nums">
                        {t.airports.flightsHandled}: {plane.totalFlightsCompleted}
                      </div>
                    </div>
                  </div>

                  {/* Assigned airport selector */}
                  <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#EFE0CF] px-4 py-3 text-xs sm:text-sm">
                    <span className="font-semibold text-[#5E544C] shrink-0">
                      {t.fleet.assignedTo}:
                    </span>
                    <select
                      value={plane.assignedAirportId}
                      onChange={(e) => onReassignAircraft(plane.id, e.target.value)}
                      className="min-w-0 max-w-full rounded-xl bg-white px-3 py-1.5 font-mono text-xs sm:text-sm font-bold text-[#26201C] border border-[#D8C4AE]/80 shadow-xs"
                    >
                      {eligibleAirports.map((ap) => {
                        const apDef = getWorldAirportDef(ap.id);
                        return (
                          <option key={ap.id} value={ap.id}>
                            {ap.iata} — {language === 'bn' ? apDef.nameBn : apDef.nameEn}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_minmax(0,1fr)] gap-2">
                    <div className="rounded-2xl bg-[#EFE0CF] px-2.5 sm:px-3 py-2.5">
                      <div className="text-[11px] sm:text-xs font-bold text-[#5E544C] whitespace-nowrap">
                        {t.fleet.incomePerShift}
                      </div>
                      <div className="mt-1 font-mono text-sm sm:text-base font-extrabold text-[#169C5E] tabular-nums whitespace-nowrap">
                        +{formatCurrency(shiftIncome)}
                      </div>
                    </div>
                    <div className="rounded-2xl bg-[#EFE0CF] px-2.5 sm:px-3 py-2.5">
                      <div className="text-[11px] sm:text-xs font-bold text-[#5E544C] whitespace-nowrap">
                        {t.fleet.upkeep}
                      </div>
                      <div className="mt-1 font-mono text-sm sm:text-base font-extrabold text-[#DC2626] tabular-nums whitespace-nowrap">
                        -{formatCurrency(upkeep)}
                      </div>
                    </div>
                    <div className="rounded-2xl bg-[#EFE0CF] px-2.5 sm:px-3 py-2.5">
                      <div className="text-[11px] sm:text-xs font-bold text-[#5E544C] whitespace-nowrap">
                        {t.fleet.netPerShift}
                      </div>
                      <div className="mt-1 font-mono text-sm sm:text-base font-extrabold text-[#26201C] tabular-nums whitespace-nowrap">
                        {netShift >= 0
                          ? `+${formatCurrency(netShift)}`
                          : `-${formatCurrency(Math.abs(netShift))}`}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 border-t border-[#DFCEBC] pt-3.5">
                    {plane.upgradeLevel < 3 ? (
                      <button
                        type="button"
                        disabled={game.cash < upgradeCost}
                        onClick={() => onUpgradeAircraft(plane.id)}
                        className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl px-2 sm:px-3 py-3 text-center transition-colors ${
                          game.cash >= upgradeCost
                            ? 'bg-[#26201C] hover:bg-[#3A312B] text-white shadow-sm'
                            : 'bg-[#EAE0D5] text-[#807368] cursor-not-allowed'
                        }`}
                      >
                        <span className="inline-flex items-center justify-center gap-1 text-[11px] sm:text-xs font-bold leading-tight whitespace-nowrap">
                          <ArrowUpCircle className="h-3.5 w-3.5 shrink-0" />
                          <span>{t.fleet.upgradePlane}</span>
                        </span>
                        <span className="mt-0.5 font-mono text-sm sm:text-base font-extrabold tabular-nums whitespace-nowrap">
                          {formatCurrency(upgradeCost)}
                        </span>
                      </button>
                    ) : (
                      <div className="flex items-center justify-center rounded-2xl bg-[#DCFCE7] px-3 py-3 text-xs sm:text-sm font-extrabold text-[#166534] whitespace-nowrap">
                        MAX Lv 3
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => onSellAircraft(plane.id)}
                      className="flex flex-col items-center justify-center gap-0.5 rounded-2xl bg-[#FEE2E2] hover:bg-[#FECACA] px-2 sm:px-3 py-3 text-center text-[#991B1B] transition-colors shadow-sm"
                    >
                      <span className="inline-flex items-center justify-center gap-1 text-[11px] sm:text-xs font-bold leading-tight whitespace-nowrap">
                        <Trash2 className="h-3.5 w-3.5 shrink-0" />
                        <span>{t.fleet.sellPlane}</span>
                      </span>
                      <span className="mt-0.5 font-mono text-sm sm:text-base font-extrabold tabular-nums whitespace-nowrap">
                        +{formatCurrency(plane.currentValue)}
                      </span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {AIRCRAFT_CATALOG.map((model) => {
            const eligibleAirports = game.airports.filter(
              (a) => a.starTier >= model.minAirportStar
            );
            const hasEligibleAirport = eligibleAirports.length > 0;
            const canAfford = game.cash >= model.purchasePrice;
            const canBuy = hasEligibleAirport && hasFreeGate && canAfford;

            const chosenId =
              selectedTargets[model.id] &&
              eligibleAirports.some((a) => a.id === selectedTargets[model.id])
                ? selectedTargets[model.id]
                : eligibleAirports.find((a) => a.id === game.activeAirportId)?.id ??
                  eligibleAirports[0]?.id;

            return (
              <article
                key={model.id}
                className="rounded-[28px] bg-gradient-to-b from-[#FDF2E2] to-[#F7EEBE] p-5 text-[#26201C] shadow-lg flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="border-b border-[#DFCEBC]/80 pb-2 text-center">
                    <h3 className="font-display text-lg font-extrabold tracking-tight text-[#1E2736] leading-tight">
                      {model.nameEn}
                    </h3>
                  </div>

                  <div className="flex items-start gap-3.5">
                    <AircraftSilhouetteBadge
                      role={model.role}
                      code={model.code}
                      className="h-16 w-24 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-lg bg-[#EFE0CF] px-2 py-0.5 text-xs font-bold">
                          <Star className="h-3 w-3 fill-[#F7CA44] text-[#D97706]" />
                          {model.minAirportStar}★ {t.starShort[model.minAirportStar]}
                        </span>
                        <span className="rounded-lg bg-[#26201C] px-2 py-0.5 font-mono text-xs font-extrabold text-[#F7CA44]">
                          Cat {model.category}
                        </span>
                      </div>
                      <div className="mt-1.5 font-mono text-xs font-bold text-[#5E544C]">
                        {model.code}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-[#5E544C]">
                    <span className="rounded-lg bg-[#EFE0CF] px-2 py-0.5">
                      {model.requiredCrew} {t.tower.crewLabel}
                    </span>
                    <span className="rounded-lg bg-[#EFE0CF] px-2 py-0.5">
                      {model.handlingMinutes} {t.tower.minutesShort}
                    </span>
                    {model.requiredEquipment.map((eqId) => {
                      const eq = getGroundEquipmentDef(eqId);
                      return (
                        <span key={eqId} className="rounded-lg bg-[#EFE0CF] px-2 py-0.5">
                          {language === 'bn' ? eq.shortBn : eq.shortEn}
                        </span>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-xl bg-[#EFE0CF] p-2">
                      <div className="text-xs font-bold text-[#5E544C]">
                        {t.fleet.incomePerShift}
                      </div>
                      <div className="font-mono font-extrabold text-[#169C5E] tabular-nums">
                        +{formatCurrency(model.shiftFlightIncome)}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#EFE0CF] p-2">
                      <div className="text-xs font-bold text-[#5E544C]">{t.fleet.upkeep}</div>
                      <div className="font-mono font-extrabold text-[#DC2626] tabular-nums">
                        -{formatCurrency(model.shiftUpkeep)}
                      </div>
                    </div>
                  </div>

                  {hasEligibleAirport ? (
                    eligibleAirports.length > 1 && (
                      <select
                        value={chosenId}
                        onChange={(e) =>
                          setSelectedTargets((prev) => ({
                            ...prev,
                            [model.id]: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl bg-[#EFE0CF] px-3 py-2 font-mono text-xs font-bold text-[#26201C]"
                      >
                        {eligibleAirports.map((ap) => (
                          <option key={ap.id} value={ap.id}>
                            {t.fleet.assignedTo}: {ap.iata} ({ap.starTier}★)
                          </option>
                        ))}
                      </select>
                    )
                  ) : (
                    <div className="rounded-xl bg-[#FEE2E2] px-3 py-2 text-xs font-bold text-[#991B1B]">
                      {t.fleet.noEligibleAirport}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-[#DFCEBC] pt-3">
                  <div className="font-mono text-base font-extrabold tabular-nums">
                    {formatCurrency(model.purchasePrice)}
                  </div>
                  <button
                    type="button"
                    disabled={!canBuy}
                    onClick={() => onBuyAircraft(model.id, chosenId)}
                    className={`min-h-[44px] rounded-2xl px-4 py-2 text-xs sm:text-sm font-bold transition-colors ${
                      canBuy
                        ? 'bg-[#F7CA44] hover:bg-[#EBBF36] text-[#26201C]'
                        : 'bg-[#E5D5C3] text-[#807368] cursor-not-allowed'
                    }`}
                  >
                    {t.fleet.buyBtn}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
