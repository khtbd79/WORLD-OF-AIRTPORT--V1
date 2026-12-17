import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, ChevronDown, Star } from 'lucide-react';
import cargoHubImg from '../../assets/images/facility_cargo_hub_1797510614081.jpg';
import checkinHallImg from '../../assets/images/facility_checkin_hall_1797510610587.jpg';
import dutyFreeLoungeImg from '../../assets/images/facility_duty_free_lounge_1797510614065.jpg';
import mroHangarImg from '../../assets/images/facility_mro_hangar_1797510613671.jpg';
import retailConcourseImg from '../../assets/images/facility_retail_concourse_1797510613727.jpg';
import transitHotelImg from '../../assets/images/facility_transit_hotel_1797510614192.jpg';
import { AIRPORT_FACILITIES, getWorldAirportDef } from '../../data/airports';
import { getT } from '../../data/i18n';
import { formatCurrency } from '../../engine/prng';
import { GameState, LanguageCode } from '../../types/game';

const FACILITY_IMAGE_MAP: Record<string, string> = {
  checkin_hall: checkinHallImg,
  concourse_shops: retailConcourseImg,
  duty_free: dutyFreeLoungeImg,
  cargo_warehouse: cargoHubImg,
  mro_hangar: mroHangarImg,
  sky_hotel: transitHotelImg,
};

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
  const [airportMenuOpen, setAirportMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const t = getT(language);

  useEffect(() => {
    if (!airportMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setAirportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [airportMenuOpen]);

  const selectedAp =
    game.airports.find((a) => a.id === selectedAirportId) ?? game.airports[0];
  const selectedDef = getWorldAirportDef(selectedAp.id);

  return (
    <div className="space-y-5">
      <div className="flex w-full flex-col items-stretch gap-3">
        <header className="w-full rounded-2xl bg-[#252A36] p-1.5">
          <div className="flex w-full items-center justify-center rounded-xl bg-[#F7CA44] px-5 py-2.5 text-lg sm:text-xl font-extrabold text-[#26201C] shadow-sm text-center">
            <span>{t.facilities.title}</span>
          </div>
        </header>

        <div
          ref={dropdownRef}
          className="relative flex items-center justify-center rounded-2xl bg-[#252A36] border border-white/10 px-4 py-2"
        >
          <button
            type="button"
            aria-label={t.facilities.forAirport}
            aria-expanded={airportMenuOpen}
            onClick={() => setAirportMenuOpen((prev) => !prev)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1A202B] border border-white/15 px-4 py-1.5 text-xs sm:text-sm font-bold text-white hover:bg-[#212938] transition-colors"
          >
            <span>
              {selectedAp.iata} —{' '}
              {language === 'bn' ? selectedDef.nameBn : selectedDef.nameEn}
            </span>
            <span className="inline-flex items-center gap-0.5">
              <span>(</span>
              {Array.from({ length: selectedAp.starTier }).map((_, idx) => (
                <Star
                  key={idx}
                  className="h-3.5 w-3.5 fill-[#F7CA44] text-[#F7CA44] shrink-0"
                />
              ))}
              <span>)</span>
            </span>
            <ChevronDown
              className={`h-4 w-4 text-white/75 shrink-0 transition-transform ${
                airportMenuOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {airportMenuOpen && (
            <div className="absolute top-full mt-2 z-30 w-full max-w-xs rounded-2xl bg-[#1A202B] border border-white/15 p-1.5 shadow-2xl space-y-1">
              {game.airports.map((ap) => {
                const apDef = getWorldAirportDef(ap.id);
                const isSelected = ap.id === selectedAp.id;
                return (
                  <button
                    key={ap.id}
                    type="button"
                    onClick={() => {
                      setSelectedAirportId(ap.id);
                      setAirportMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs sm:text-sm font-bold transition-colors ${
                      isSelected
                        ? 'bg-[#F7CA44]/15 text-[#F7CA44]'
                        : 'text-white/90 hover:bg-white/10'
                    }`}
                  >
                    <span>
                      {ap.iata} — {language === 'bn' ? apDef.nameBn : apDef.nameEn}
                    </span>
                    <span className="inline-flex items-center gap-0.5">
                      <span>(</span>
                      {Array.from({ length: ap.starTier }).map((_, idx) => (
                        <Star
                          key={idx}
                          className="h-3.5 w-3.5 fill-[#F7CA44] text-[#F7CA44] shrink-0"
                        />
                      ))}
                      <span>)</span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {AIRPORT_FACILITIES.map((fac) => {
          const isInstalled = selectedAp.facilitiesInstalled.includes(fac.id);
          const starMet = selectedAp.starTier >= fac.minAirportStar;
          const canBuild = !isInstalled && starMet && game.cash >= fac.buildCost;
          const facilityName = language === 'bn' ? fac.nameBn : fac.nameEn;
          const facilityImg = FACILITY_IMAGE_MAP[fac.id] ?? checkinHallImg;

          return (
            <article
              key={fac.id}
              className="rounded-[28px] bg-gradient-to-b from-[#FDF2E2] to-[#F7EEBE] p-5 text-[#26201C] shadow-lg flex flex-col justify-between space-y-4"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3.5">
                  <div className="h-24 w-24 sm:h-28 sm:w-28 rounded-2xl overflow-hidden bg-[#EFE0CF] ring-1 ring-[#DFCEBC]/90 shadow-sm shrink-0">
                    <img
                      src={facilityImg}
                      alt={facilityName}
                      loading="eager"
                      decoding="sync"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>

                  <div className="flex-1 min-w-0 flex flex-col items-end text-right space-y-1.5">
                    <h3 className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-[#1E2736] leading-snug">
                      {facilityName}
                    </h3>
                    <span className="inline-flex items-center gap-1 rounded-xl bg-[#EFE0CF] px-3 py-1 text-xs sm:text-sm font-bold text-[#5E544C] whitespace-nowrap">
                      <Star className="h-3.5 w-3.5 fill-[#F7CA44] text-[#D97706] shrink-0" />
                      <span>{t.starShort[fac.minAirportStar]}</span>
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="min-w-0 overflow-hidden rounded-2xl bg-[#EFE0CF] px-3.5 py-2.5">
                    <div className="text-xs font-bold text-[#5E544C] whitespace-nowrap truncate">
                      {t.facilities.shiftIncome}
                    </div>
                    <div className="mt-1 font-mono text-sm sm:text-base font-extrabold text-[#169C5E] tabular-nums whitespace-nowrap">
                      +{formatCurrency(fac.shiftIncome)}
                    </div>
                  </div>
                  <div className="min-w-0 overflow-hidden rounded-2xl bg-[#EFE0CF] px-3.5 py-2.5">
                    <div className="text-xs font-bold text-[#5E544C] whitespace-nowrap truncate">
                      {t.facilities.flightBonus}
                    </div>
                    <div className="mt-1 font-mono text-sm sm:text-base font-extrabold text-[#26201C] tabular-nums whitespace-nowrap">
                      +{fac.flightBonusPct}%
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-[#DFCEBC] pt-3.5">
                <div className="min-w-0 font-mono text-lg sm:text-xl font-extrabold text-[#26201C] tabular-nums whitespace-nowrap">
                  {formatCurrency(fac.buildCost)}
                </div>

                {isInstalled ? (
                  <span className="shrink-0 inline-flex items-center gap-1.5 rounded-2xl bg-[#DCFCE7] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#166534] whitespace-nowrap">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>{t.facilities.installed}</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={!canBuild}
                    onClick={() => onBuildFacility(selectedAp.id, fac.id)}
                    className={`shrink-0 inline-flex min-h-[46px] items-center justify-center rounded-2xl px-5 py-2.5 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap ${
                      canBuild
                        ? 'bg-[#F7CA44] hover:bg-[#EBBF36] text-[#26201C] shadow-sm'
                        : 'bg-[#EAE0D5] text-[#807368] cursor-not-allowed'
                    }`}
                  >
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
