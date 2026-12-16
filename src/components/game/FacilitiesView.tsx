import React, { useState } from 'react';
import { Building2, CheckCircle2, Lock, Star } from 'lucide-react';
import { AIRPORT_FACILITIES, getWorldAirportDef } from '../../data/airports';
import { getT } from '../../data/i18n';
import { formatCurrency } from '../../engine/prng';
import { GameState, LanguageCode } from '../../types/game';

interface FacilitiesViewProps {
  game: GameState;
  language: LanguageCode;
  onBuildFacility: (airportId: string, facilityId: string) => void;
}

export const FacilitiesView: React.FC<FacilitiesViewProps> = ({
  game,
  language,
  onBuildFacility,
}) => {
  const [selectedAirportId, setSelectedAirportId] = useState(game.activeAirportId);
  const t = getT(language);

  const selectedAp =
    game.airports.find((a) => a.id === selectedAirportId) ?? game.airports[0];
  const selectedDef = getWorldAirportDef(selectedAp.id);

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
            {t.facilities.title}
          </h2>
          <p className="mt-1 text-sm text-white/75 max-w-2xl">
            {t.facilities.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-white/70">
            {t.facilities.forAirport}:
          </span>
          <select
            value={selectedAp.id}
            onChange={(e) => setSelectedAirportId(e.target.value)}
            className="rounded-2xl bg-[#252A36] border border-white/15 px-3.5 py-2 text-xs sm:text-sm font-bold text-white"
          >
            {game.airports.map((ap) => {
              const apDef = getWorldAirportDef(ap.id);
              return (
                <option key={ap.id} value={ap.id}>
                  {ap.iata} — {language === 'bn' ? apDef.nameBn : apDef.nameEn} (
                  {ap.starTier}★)
                </option>
              );
            })}
          </select>
        </div>
      </header>

      <div className="rounded-2xl bg-[#252A36] px-4 py-3 text-xs sm:text-sm text-white/85 flex items-center justify-between">
        <span>
          {language === 'bn' ? selectedDef.nameBn : selectedDef.nameEn} ({selectedAp.iata})
        </span>
        <span className="inline-flex items-center gap-1 font-bold text-[#F7CA44]">
          <Star className="h-4 w-4 fill-[#F7CA44]" />
          {t.starLabels[selectedAp.starTier]}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {AIRPORT_FACILITIES.map((fac) => {
          const isInstalled = selectedAp.facilitiesInstalled.includes(fac.id);
          const starMet = selectedAp.starTier >= fac.minAirportStar;
          const canBuild = !isInstalled && starMet && game.cash >= fac.buildCost;

          return (
            <article
              key={fac.id}
              className="rounded-3xl bg-[#F6E7D7] p-5 text-[#26201C] shadow-lg flex flex-col justify-between space-y-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#EFE0CF] text-[#26201C]">
                    <Building2 className="h-5 w-5" />
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-[#EFE0CF] px-2.5 py-1 text-[11px] font-bold text-[#5E544C]">
                    <Star className="h-3 w-3 fill-[#F7CA44] text-[#D97706]" />
                    {fac.minAirportStar}★ {t.starShort[fac.minAirportStar]}
                  </span>
                </div>

                <h3 className="font-display text-lg font-bold leading-snug">
                  {language === 'bn' ? fac.nameBn : fac.nameEn}
                </h3>
                <p className="text-xs text-[#5E544C] leading-relaxed">
                  {language === 'bn' ? fac.descBn : fac.descEn}
                </p>

                <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                  <div className="rounded-xl bg-[#EFE0CF] p-2.5">
                    <div className="text-[10px] text-[#665B53]">
                      {t.facilities.shiftIncome}
                    </div>
                    <div className="font-mono font-bold text-[#169C5E] tabular-nums">
                      +{formatCurrency(fac.shiftIncome)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#EFE0CF] p-2.5">
                    <div className="text-[10px] text-[#665B53]">
                      {t.facilities.flightBonus}
                    </div>
                    <div className="font-mono font-bold text-[#26201C] tabular-nums">
                      +{fac.flightBonusPct}%
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-[#DFCEBC] pt-3">
                <div className="font-mono text-base font-extrabold tabular-nums">
                  {formatCurrency(fac.buildCost)}
                </div>

                {isInstalled ? (
                  <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#DCFCE7] px-3 py-2 text-xs font-bold text-[#166534]">
                    <CheckCircle2 className="h-4 w-4" />
                    {t.facilities.installed}
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={!canBuild}
                    onClick={() => onBuildFacility(selectedAp.id, fac.id)}
                    className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl px-4 py-2 text-xs sm:text-sm font-bold transition-colors ${
                      canBuild
                        ? 'bg-[#F7CA44] hover:bg-[#EBBF36] text-[#26201C]'
                        : 'bg-[#E5D5C3] text-[#807368] cursor-not-allowed'
                    }`}
                  >
                    {!starMet && <Lock className="h-3.5 w-3.5" />}
                    <span>{t.facilities.buildBtn}</span>
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
