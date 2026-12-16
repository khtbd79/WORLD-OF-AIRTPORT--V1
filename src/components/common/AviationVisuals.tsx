import React, { useState } from 'react';
import { Plane, Radar, ShieldCheck, Sparkles, TowerControl, Users, Wrench } from 'lucide-react';
import { AircraftRole, GroundEquipmentId } from '../../types/game';
import clayAirportDac from '../../assets/images/clay_airport_dac_1797403030786.webp';
import clayAirportKtm from '../../assets/images/clay_airport_ktm_1797403033171.webp';
import clayAirportDel from '../../assets/images/clay_airport_del_1797403717738.webp';
import clayAirportBkk from '../../assets/images/clay_airport_bkk_1797403054212.webp';
import clayAirportDxb from '../../assets/images/clay_airport_dxb_1797403054926.webp';
import clayAirportSin from '../../assets/images/clay_airport_sin_1797403057583.webp';
import clayAirportIst from '../../assets/images/clay_airport_ist_1797403055900.webp';
import clayAirportHnd from '../../assets/images/clay_airport_hnd_1797403734285.webp';
import clayAirportLhr from '../../assets/images/clay_airport_lhr_1797403057046.webp';
import clayAirportJfk from '../../assets/images/clay_airport_jfk_1797403734271.webp';
import clayPlanePassenger from '../../assets/images/clay_plane_passenger_1797403078212.webp';
import clayPlaneCargo from '../../assets/images/clay_plane_cargo_1797403079157.webp';
import clayPlaneVip from '../../assets/images/clay_plane_vip_1797403077084.webp';
import groundCrewImg from '../../assets/images/ground_crew_team_1797406469864.jpg';
import gseGpuImg from '../../assets/images/gse_gpu_unit_1797406471090.jpg';
import gseFuelImg from '../../assets/images/gse_fuel_truck_1797406469767.jpg';
import gseLoaderImg from '../../assets/images/gse_baggage_loader_1797406471395.jpg';
import gseTugImg from '../../assets/images/gse_pushback_tug_1797406469569.jpg';
import runwayStripImg from '../../assets/images/airport_runway_strip_1797418781774.jpg';
import airportEmptyStandImg from '../../assets/images/stand_empty_transparent.png';
import airportOccupiedStandImg from '../../assets/images/stand_occupied_transparent.png';

const AIRPORT_CLAY_MAP: Record<string, string> = {
  DAC: clayAirportDac,
  KTM: clayAirportKtm,
  DEL: clayAirportDel,
  BKK: clayAirportBkk,
  DXB: clayAirportDxb,
  SIN: clayAirportSin,
  IST: clayAirportIst,
  HND: clayAirportHnd,
  LHR: clayAirportLhr,
  JFK: clayAirportJfk,
};

const PLANE_CLAY_MAP: Record<AircraftRole, string> = {
  passenger: clayPlanePassenger,
  cargo: clayPlaneCargo,
  vip: clayPlaneVip,
};

export const WorldOfAirportsLogo: React.FC<{
  subtitle?: string;
  compact?: boolean;
  className?: string;
}> = ({ subtitle, compact = false, className = '' }) => {
  return (
    <div className={`flex flex-col items-center text-center select-none ${className}`}>
      <div className="inline-flex items-center gap-3">
        <div
          className={`flex items-center justify-center rounded-2xl bg-[#F7CA44] text-[#191C24] shadow-lg shadow-black/30 ${
            compact ? 'h-9 w-9' : 'h-12 w-12 sm:h-14 sm:w-14'
          }`}
        >
          <Plane className={compact ? 'h-5 w-5 -rotate-12' : 'h-7 w-7 -rotate-12'} />
        </div>
        <div className="text-left">
          <div
            className={`font-display font-extrabold tracking-tight text-white leading-none ${
              compact ? 'text-lg' : 'text-2xl sm:text-3xl'
            }`}
          >
            World of <span className="text-[#F7CA44]">Airports</span>
          </div>
          {subtitle && !compact && (
            <div className="mt-1 text-xs sm:text-sm font-medium text-white/75 tracking-wide">
              {subtitle}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const AircraftSilhouetteBadge: React.FC<{
  role: AircraftRole;
  code: string;
  className?: string;
}> = ({ role, code, className = '' }) => {
  const [imgErr, setImgErr] = useState(false);
  const src = PLANE_CLAY_MAP[role] ?? clayPlanePassenger;

  if (!imgErr) {
    return (
      <div className={`relative flex items-center justify-center ${className}`}>
        <img
          src={src}
          alt={code}
          referrerPolicy="no-referrer"
          onError={() => setImgErr(true)}
          className="h-full w-full object-contain drop-shadow-[0_8px_12px_rgba(38,32,28,0.16)]"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative flex flex-col items-center justify-center rounded-2xl bg-gradient-to-br from-[#1E2433] to-[#2B3347] text-white p-3 ${className}`}
    >
      <Plane className="h-9 w-9 text-[#F7CA44] -rotate-12" />
      <span className="mt-1.5 font-mono text-xs font-bold tracking-wider text-white/90">
        {code}
      </span>
    </div>
  );
};

export const AirportHubIllustration: React.FC<{
  iata: string;
  accentColor: string;
  unlocked?: boolean;
  className?: string;
}> = ({ iata, accentColor, className = '' }) => {
  const [imgErr, setImgErr] = useState(false);
  const src = AIRPORT_CLAY_MAP[iata] ?? clayAirportDac;

  if (!imgErr) {
    return (
      <div className={`relative flex items-center justify-center ${className}`}>
        <img
          src={src}
          alt={`${iata} airport 3D diorama`}
          referrerPolicy="no-referrer"
          onError={() => setImgErr(true)}
          className="h-full w-full object-contain mix-blend-multiply drop-shadow-[0_10px_16px_rgba(38,32,28,0.16)]"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative flex flex-col items-center justify-center overflow-hidden rounded-2xl bg-[#1E2433] text-white ${className}`}
    >
      <TowerControl className="h-9 w-9" style={{ color: accentColor }} />
      <span className="mt-1 font-mono text-sm font-extrabold tracking-widest text-white/90">
        {iata}
      </span>
    </div>
  );
};

export const DashboardMiniIllustration: React.FC<{
  kind: 'training' | 'insurance' | 'amenity' | 'contract';
  className?: string;
}> = ({ kind, className = 'w-14 h-14' }) => {
  if (kind === 'training') {
    return (
      <div className={`flex items-center justify-center rounded-2xl bg-[#E8D7C5] text-[#26201C] ${className}`}>
        <Radar className="h-7 w-7 text-[#1E293B]" />
      </div>
    );
  }
  if (kind === 'insurance') {
    return (
      <div className={`flex items-center justify-center rounded-2xl bg-[#DCFCE7] text-[#166534] ${className}`}>
        <ShieldCheck className="h-7 w-7" />
      </div>
    );
  }
  if (kind === 'amenity') {
    return (
      <div className={`flex items-center justify-center rounded-2xl bg-[#DBEAFE] text-[#1E40AF] ${className}`}>
        <Sparkles className="h-7 w-7" />
      </div>
    );
  }
  return (
    <div className={`flex items-center justify-center rounded-2xl bg-[#FEF3C7] text-[#92400E] ${className}`}>
      <TowerControl className="h-7 w-7" />
    </div>
  );
};

const GSE_IMAGE_MAP: Record<GroundEquipmentId, string> = {
  gpu: gseGpuImg,
  fuel_truck: gseFuelImg,
  baggage_loader: gseLoaderImg,
  pushback_tug: gseTugImg,
};

export const GroundCrewImage: React.FC<{ className?: string }> = ({
  className = 'h-16 w-16',
}) => {
  const [err, setErr] = useState(false);
  if (err) {
    return (
      <div
        className={`flex items-center justify-center rounded-2xl bg-[#1B2432] text-[#F7CA44] ${className}`}
      >
        <Users className="h-7 w-7" />
      </div>
    );
  }
  return (
    <img
      src={groundCrewImg}
      alt="Crew"
      onError={() => setErr(true)}
      className={`rounded-2xl object-cover bg-[#1B2432] shrink-0 ${className}`}
    />
  );
};

export const GroundEquipmentImage: React.FC<{
  id: GroundEquipmentId;
  alt: string;
  className?: string;
}> = ({ id, alt, className = 'h-16 w-16' }) => {
  const [err, setErr] = useState(false);
  const src = GSE_IMAGE_MAP[id];
  if (err || !src) {
    return (
      <div
        className={`flex items-center justify-center rounded-2xl bg-[#1B2432] text-[#F7CA44] ${className}`}
      >
        <Wrench className="h-7 w-7" />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      onError={() => setErr(true)}
      className={`rounded-2xl object-cover bg-[#1B2432] shrink-0 ${className}`}
    />
  );
};

export const RunwayStripVisual: React.FC<{
  endA: string;
  endB: string;
  activeFlight?: {
    aircraftCode: string;
    direction: 'landing' | 'takeoff';
    progress: number;
  } | null;
  selected?: boolean;
  onClick?: () => void;
  className?: string;
}> = ({
  endA,
  endB,
  activeFlight = null,
  selected = false,
  onClick,
  className = '',
}) => {
  const [err, setErr] = useState(false);

  const clampedProgress = activeFlight
    ? Math.max(0, Math.min(1, activeFlight.progress))
    : 0;
  const isTakeoff = activeFlight?.direction === 'takeoff';
  const easedProgress = activeFlight
    ? isTakeoff
      ? Math.pow(clampedProgress, 1.35)
      : 1 - Math.pow(1 - clampedProgress, 1.25)
    : 0;
  const planeLeftPct = isTakeoff
    ? 90 - easedProgress * 80
    : 10 + easedProgress * 80;

  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative block w-full h-11 sm:h-12 rounded-full overflow-hidden bg-[#262B32] border shadow-inner select-none transition-all text-left ${
        selected
          ? 'border-[#169C5E] ring-2 ring-[#169C5E]/60'
          : activeFlight
            ? activeFlight.direction === 'landing'
              ? 'border-[#F7CA44] ring-2 ring-[#F7CA44]/40'
              : 'border-[#34D399] ring-2 ring-[#34D399]/40'
            : 'border-[#26201C]/25 hover:border-[#26201C]/50'
      } ${className}`}
    >
      {!err ? (
        <img
          src={runwayStripImg}
          alt={`Runway ${endA}/${endB}`}
          referrerPolicy="no-referrer"
          onError={() => setErr(true)}
          className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 w-full h-auto"
        />
      ) : (
        <div className="h-full w-full flex items-center px-5 bg-[#262B32]">
          <div className="w-full border-t-2 border-dashed border-white/75" />
        </div>
      )}

      <span className="absolute left-[18.5%] top-1/2 -translate-x-1/2 -translate-y-1/2 rounded bg-[#262B32]/85 px-1.5 py-0.5 font-mono text-xs sm:text-sm font-black tracking-wider text-white">
        {endA}
      </span>

      <span className="absolute right-[18.5%] top-1/2 translate-x-1/2 -translate-y-1/2 rounded bg-[#262B32]/85 px-1.5 py-0.5 font-mono text-xs sm:text-sm font-black tracking-wider text-white">
        {endB}
      </span>

      {activeFlight && (
        <div
          style={{ left: `${planeLeftPct}%` }}
          className={`pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 flex items-center gap-1 ${
            isTakeoff ? 'flex-row-reverse' : ''
          }`}
        >
          <span
            className={`inline-flex h-7 w-7 items-center justify-center rounded-full shadow-md ring-2 ring-[#1D2634] ${
              activeFlight.direction === 'landing'
                ? 'bg-[#F7CA44] text-[#1D2634]'
                : 'bg-[#34D399] text-[#1D2634]'
            }`}
          >
            <Plane
              className={`h-4 w-4 fill-current ${
                isTakeoff ? '-rotate-[135deg]' : 'rotate-45'
              }`}
            />
          </span>
          <span className="rounded bg-[#1D2634]/90 px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-white shadow">
            {activeFlight.aircraftCode}
          </span>
        </div>
      )}
    </button>
  );
};

export const AirportStandIllustration: React.FC<{
  occupied?: boolean;
  locked?: boolean;
  selected?: boolean;
  className?: string;
}> = ({ occupied = false, locked = false, selected = false, className = '' }) => {
  const [err, setErr] = useState(false);
  const src = occupied ? airportOccupiedStandImg : airportEmptyStandImg;

  if (!err) {
    return (
      <div className={`relative flex items-center justify-center overflow-visible ${className}`}>
        <img
          src={src}
          alt="Airport Stand"
          referrerPolicy="no-referrer"
          onError={() => setErr(true)}
          className={`h-full w-full object-contain select-none transition-transform ${
            selected
              ? 'scale-110 drop-shadow-[0_6px_12px_rgba(22,156,94,0.4)]'
              : 'scale-105 drop-shadow-[0_5px_9px_rgba(38,32,28,0.14)]'
          } ${locked ? 'opacity-55 grayscale-[30%]' : ''}`}
        />
      </div>
    );
  }

  return (
    <div className={`flex items-center justify-center ${className}`}>
      <TowerControl className="h-8 w-8 text-[#5E544C]" />
    </div>
  );
};
