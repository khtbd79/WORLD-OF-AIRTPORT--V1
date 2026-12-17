import React from 'react';
import {
  Check,
  CheckCircle2,
  DoorOpen,
  Lock,
  Plane,
  Sparkles,
  Star,
} from 'lucide-react';
import { getWorldAirportDef, WORLD_AIRPORTS } from '../../data/airports';
import { getT } from '../../data/i18n';
import {
  computeAirportShiftPassiveIncome,
  computeGateExpandCost,
  getAirportGatesCount,
} from '../../engine/finance';
import { formatCurrency } from '../../engine/prng';
import { AirportStarTier, GameState, LanguageCode } from '../../types/game';
import { AirportHubIllustration } from '../common/AviationVisuals';

interface AirportsViewProps {
  game: GameState;
  language: LanguageCode;
  onSwitchAirport: (airportId: string) => void;
  onUpgradeAirportStar: (airportId: string) => void;
  onExpandGates: (airportId: string) => void;
  onBuyAirport: (airportId: string) => void;
}

const StarStrip: React.FC<{ tier: AirportStarTier }> = ({ tier }) => (
  <span className="inline-flex items-center gap-0.5" aria-hidden="true">
    {Array.from({ length: tier }).map((_, idx) => (
      <Star key={idx} className="h-4 w-4 fill-[#F59E0B] text-[#D97706]" />
    ))}
  </span>
);

export const AirportsView: React.FC<AirportsViewProps> = ({
  game,
  language,
  onSwitchAirport,
  onUpgradeAirportStar,
  onExpandGates,
  onBuyAirport,
}) => {
  const t = getT(language);
  const ownedIds = new Set(game.airports.map((a) => a.id));
  const shopAirports = WORLD_AIRPORTS.filter((a) => !ownedIds.has(a.id));

  return (
    <div className="space-y-8">
      <header>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
          {t.airports.title}
        </h2>
      </header>

      {/* Owned Airports */}
      <section className="space-y-4">
        <h3 className="font-display text-lg sm:text-xl font-bold text-[#F7CA44]">
          {t.airports.ownedTitle} ({game.airports.length}/{WORLD_AIRPORTS.length})
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {game.airports.map((ap) => {
            const def = getWorldAirportDef(ap.id);
            const isActive = game.activeAirportId === ap.id;
            const gatesCount = getAirportGatesCount(ap);
            const assignedCount = game.aircraft.filter(
              (p) => p.assignedAirportId === ap.id
            ).length;
            const passiveIncome = computeAirportShiftPassiveIncome(ap);
            const nextStarCost =
              ap.starTier === 1
                ? def.tier2UpgradeCost
                : ap.starTier === 2
                  ? def.tier3UpgradeCost
                  : null;
            const gateExpandCost = computeGateExpandCost(ap);

            return (
              <article
                key={ap.id}
                className="rounded-[28px] bg-gradient-to-b from-[#FAF0DE] via-[#FAF0DE] to-[#F7EEBE] p-5 text-[#26201C] shadow-xl flex flex-col justify-between text-center"
              >
                <div>
                  <h4 className="font-display text-xl font-extrabold leading-tight">
                    {language === 'bn' ? def.nameBn : def.nameEn} ({ap.iata})
                  </h4>

                  <div className="mt-1 inline-flex items-center justify-center gap-1.5 text-xs font-bold text-[#5E544C]">
                    <StarStrip tier={ap.starTier} />
                    <span>{t.starShort[ap.starTier]}</span>
                  </div>

                  <div className="my-2 flex justify-center">
                    <AirportHubIllustration
                      iata={ap.iata}
                      accentColor={def.accentColor}
                      unlocked
                      className="w-full max-w-[270px] h-40 sm:h-44"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 text-xs">
                    <div className="min-w-0 overflow-hidden rounded-xl bg-[#EFE0CF]/80 p-2">
                      <div className="text-[10.5px] sm:text-xs font-bold text-[#5E544C] whitespace-nowrap truncate">
                        {language === 'bn' ? 'রানওয়ে / গেট' : 'RWY / Gates'}
                      </div>
                      <div className="mt-0.5 font-mono text-xs sm:text-sm font-extrabold tabular-nums whitespace-nowrap">
                        {def.runwaysCount} · {gatesCount}/{def.maxGates}
                      </div>
                    </div>
                    <div className="min-w-0 overflow-hidden rounded-xl bg-[#EFE0CF]/80 p-2">
                      <div className="text-[10.5px] sm:text-xs font-bold text-[#5E544C] whitespace-nowrap truncate">
                        {t.airports.assignedPlanes}
                      </div>
                      <div className="mt-0.5 font-mono text-xs sm:text-sm font-extrabold tabular-nums inline-flex items-center justify-center gap-1 whitespace-nowrap">
                        <Plane className="h-3 w-3 shrink-0" />
                        {assignedCount}
                      </div>
                    </div>
                    <div className="min-w-0 overflow-hidden rounded-xl bg-[#EFE0CF]/80 p-2">
                      <div className="text-[10.5px] sm:text-xs font-bold text-[#5E544C] whitespace-nowrap truncate">
                        {t.airports.passiveBase}
                      </div>
                      <div className="mt-0.5 font-mono text-[12px] sm:text-sm font-extrabold text-[#169C5E] tabular-nums whitespace-nowrap">
                        +{formatCurrency(passiveIncome)}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 space-y-2 border-t border-[#DFCEBC] pt-3">
                  <div className="flex items-center justify-center gap-2">
                    {isActive ? (
                      <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#169C5E]">
                        <Check className="h-4 w-4 stroke-[2.8]" />
                        {t.airports.activeNow}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onSwitchAirport(ap.id)}
                        className="min-h-[38px] rounded-xl bg-[#26201C] hover:bg-[#3A312B] px-3.5 py-1.5 text-xs font-bold text-white transition-colors"
                      >
                        {t.airports.manageBtn}
                      </button>
                    )}

                    {gatesCount < def.maxGates && (
                      <button
                        type="button"
                        disabled={game.cash < gateExpandCost}
                        onClick={() => onExpandGates(ap.id)}
                        className={`inline-flex min-h-[38px] items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                          game.cash >= gateExpandCost
                            ? 'bg-[#EFE0CF] hover:bg-[#E4D1BD] text-[#26201C]'
                            : 'bg-[#E5D5C3]/70 text-[#807368] cursor-not-allowed'
                        }`}
                      >
                        <DoorOpen className="h-3.5 w-3.5" />
                        <span>
                          +1 {t.tower.gatesLabel} ({formatCurrency(gateExpandCost)})
                        </span>
                      </button>
                    )}
                  </div>

                  {nextStarCost !== null ? (
                    <button
                      type="button"
                      disabled={game.cash < nextStarCost}
                      onClick={() => onUpgradeAirportStar(ap.id)}
                      className={`w-full inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-bold transition-colors ${
                        game.cash >= nextStarCost
                          ? 'bg-[#F7CA44] hover:bg-[#EBBF36] text-[#26201C] shadow-sm'
                          : 'bg-[#E5D5C3]/70 text-[#807368] cursor-not-allowed'
                      }`}
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>
                        {ap.starTier === 1
                          ? t.tower.upgradeTo2Star
                          : t.tower.upgradeTo3Star}
                      </span>
                      <span className="font-mono tabular-nums">
                        ({formatCurrency(nextStarCost)})
                      </span>
                    </button>
                  ) : (
                    <div className="inline-flex w-full items-center justify-center gap-1 rounded-2xl bg-[#DCFCE7] px-3 py-2 text-xs font-bold text-[#166534]">
                      <CheckCircle2 className="h-4 w-4" />
                      {t.airports.maxed}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* World Airport Shop */}
      {shopAirports.length > 0 && (
        <section className="space-y-4">
          <h3 className="font-display text-lg sm:text-xl font-bold text-white">
            {t.airports.shopTitle} ({shopAirports.length})
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {shopAirports.map((def) => {
              const canBuy = game.cash >= def.unlockPrice;

              return (
                <article
                  key={def.id}
                  className="rounded-[28px] bg-gradient-to-b from-[#FAF0DE] via-[#FAF0DE] to-[#F7EEBE] p-5 text-[#26201C] shadow-xl flex flex-col justify-between text-center"
                >
                  <div>
                    <h4 className="font-display text-xl font-extrabold leading-tight">
                      {language === 'bn' ? def.nameBn : def.nameEn} ({def.iata})
                    </h4>

                    <div className="mt-1 inline-flex items-center justify-center gap-1.5 text-xs font-bold text-[#5E544C]">
                      <StarStrip tier={1} />
                      <span>{t.starShort[1]}</span>
                    </div>

                    <div className="my-2 flex justify-center">
                      <AirportHubIllustration
                        iata={def.iata}
                        accentColor={def.accentColor}
                        unlocked
                        className="w-full max-w-[270px] h-40 sm:h-44"
                      />
                    </div>

                    <div className="font-mono text-xl font-extrabold text-[#26201C] tabular-nums">
                      {formatCurrency(def.unlockPrice)}
                    </div>
                    <div className="mt-0.5 text-xs font-semibold text-[#5E544C] font-mono tabular-nums">
                      {language === 'bn'
                        ? `${def.runwaysCount} রানওয়ে · ${def.maxGates} গেট`
                        : `${def.runwaysCount} RWY · ${def.maxGates} Gates`}
                    </div>
                    <div className="mt-0.5 text-xs font-semibold text-[#169C5E] font-mono tabular-nums">
                      +{formatCurrency(def.baseFlightIncome)}/flt · +
                      {formatCurrency(def.basePassiveShiftIncome)}/shift
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#DFCEBC]">
                    <button
                      type="button"
                      disabled={!canBuy}
                      onClick={() => onBuyAirport(def.id)}
                      className={`w-full inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-bold transition-all ${
                        canBuy
                          ? 'bg-[#F7CA44] hover:bg-[#EBBF36] text-[#26201C] shadow-sm'
                          : 'bg-[#E5D5C3]/75 text-[#807368] cursor-not-allowed'
                      }`}
                    >
                      {!canBuy && <Lock className="h-4 w-4" />}
                      <span>{t.airports.buyAirportBtn}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
