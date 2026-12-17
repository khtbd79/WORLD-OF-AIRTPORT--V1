import React, { useEffect, useState } from 'react';
import { GROUND_EQUIPMENT } from '../../data/airports';
import { getT } from '../../data/i18n';
import {
  computeCrewHireCost,
  DAILY_FREE_CREW_AMOUNT,
  getAirportHandlingStats,
  getDailyFreeCrewStatus,
  getEquipmentOwnedCount,
  MAX_EQUIPMENT_PER_AIRPORT,
  MAX_PERMANENT_CREW,
} from '../../engine/finance';
import { formatCurrency } from '../../engine/prng';
import { GameState, GroundEquipmentId, LanguageCode } from '../../types/game';
import { GroundCrewImage, GroundEquipmentImage } from '../common/AviationVisuals';

interface GroundOpsViewProps {
  game: GameState;
  language: LanguageCode;
  onHireCrew: (airportId: string) => void;
  onBuyEquipment: (airportId: string, eqId: GroundEquipmentId) => void;
  onSwitchAirport: (airportId: string) => void;
}

export const GroundOpsView: React.FC<GroundOpsViewProps> = ({
  game,
  language,
  onHireCrew,
  onBuyEquipment,
  onSwitchAirport,
}) => {
  const t = getT(language);
  const activeAp =
    game.airports.find((a) => a.id === game.activeAirportId) ?? game.airports[0];
  const activeQueue = game.queuesByAirport[activeAp.id] ?? game.incomingFlights;

  const [now, setNow] = useState(() => Date.now());
  const hasCooldownActive = (game.dailyFreeCrewResetAt ?? 0) > now;

  useEffect(() => {
    if (!hasCooldownActive) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 15000);
    return () => window.clearInterval(id);
  }, [hasCooldownActive]);

  const { totalCrew, busyCrew, freeCrew } = getAirportHandlingStats(
    activeAp,
    activeQueue
  );
  const dailyFree = getDailyFreeCrewStatus(game, now);
  const crewHireCost = computeCrewHireCost(activeAp);

  return (
    <div className="space-y-4">
      <section className="rounded-[28px] bg-[#FAF0DE] p-5 sm:p-6 space-y-4 text-[#26201C] shadow-xl">
        <div className="flex flex-col items-center gap-2.5 text-center">
          <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#26201C] text-center">
            {t.tower.opsTitle}
          </h2>

          {game.airports.length > 1 && (
            <div className="flex flex-wrap items-center justify-center gap-1.5">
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
                  {ap.iata}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Crew Card with Image — Dark Card inside Warm Cream Hub */}
        <div className="rounded-2xl bg-[#151C26] border border-white/10 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 text-white shadow-md">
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

        {/* 4 Ground Equipment Cards — Dark Cards inside Warm Cream Hub */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {GROUND_EQUIPMENT.map((eq) => {
            const ownedCount = getEquipmentOwnedCount(activeAp, eq.id);
            const isMaxed = ownedCount >= MAX_EQUIPMENT_PER_AIRPORT;
            const canBuy = !isMaxed && game.cash >= eq.buyCost;
            const eqTitle = language === 'bn' ? eq.nameBn : eq.nameEn;

            return (
              <div
                key={eq.id}
                className={`rounded-2xl p-3.5 border flex items-center gap-3.5 text-white shadow-md transition-colors ${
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
    </div>
  );
};
