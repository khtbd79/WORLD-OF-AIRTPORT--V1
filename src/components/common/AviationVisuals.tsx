import React, { useState } from 'react';
import { Plane, Radar, ShieldCheck, Sparkles, TowerControl } from 'lucide-react';
import { AircraftRole } from '../../types/game';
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
          className="h-full w-full object-contain drop-shadow-[0_10px_16px_rgba(38,32,28,0.16)]"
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
