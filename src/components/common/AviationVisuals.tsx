import React, { useState } from 'react';
import { Plane, Radar, ShieldCheck, Sparkles, TowerControl, Users, Wrench } from 'lucide-react';
import { AircraftRole, GroundEquipmentId, NavSection } from '../../types/game';
import realIsoAirportDacImg from '../../assets/images/real_iso_airport_hub_1797484445966_transparent.png';
import realIsoAirportKtmImg from '../../assets/images/real_airport_ktm_iso_1797485071354_transparent.png';
import realIsoAirportDxbSinImg from '../../assets/images/real_airport_dxb_sin_iso_1797485074235_transparent.png';
import realIsoAirportLhrJfkImg from '../../assets/images/real_airport_lhr_jfk_iso_1797485071429_transparent.png';
import realIsoPlanePassengerImg from '../../assets/images/real_plane_passenger_full_1797485073134_transparent.png';
import realIsoPlaneCargoImg from '../../assets/images/real_plane_cargo_full_1797485075325_transparent.png';
import realIsoPlaneVipImg from '../../assets/images/real_plane_vip_full_1797485073866_transparent.png';
import groundCrewImg from '../../assets/images/ground_crew_team_1797406469864.jpg';
import gseGpuImg from '../../assets/images/gse_gpu_unit_1797406471090.jpg';
import gseFuelImg from '../../assets/images/gse_fuel_truck_1797406469767.jpg';
import gseLoaderImg from '../../assets/images/gse_baggage_loader_1797406471395.jpg';
import gseTugImg from '../../assets/images/gse_pushback_tug_1797406469569.jpg';
import runwayStripImg from '../../assets/images/airport_runway_strip_1797418781774.jpg';
import realIsoStandEmptyImg from '../../assets/images/real_iso_stand_empty_1797484445501_transparent.png';
import realIsoStandOccupiedImg from '../../assets/images/real_iso_stand_occupied_1797484445440_transparent.png';

const AIRPORT_REAL_MAP: Record<string, string> = {
  DAC: realIsoAirportDacImg,
  KTM: realIsoAirportKtmImg,
  DEL: realIsoAirportDacImg,
  BKK: realIsoAirportLhrJfkImg,
  DXB: realIsoAirportDxbSinImg,
  SIN: realIsoAirportDxbSinImg,
  IST: realIsoAirportDxbSinImg,
  HND: realIsoAirportDacImg,
  LHR: realIsoAirportLhrJfkImg,
  JFK: realIsoAirportLhrJfkImg,
};

const PLANE_REAL_MAP: Record<AircraftRole, string> = {
  passenger: realIsoPlanePassengerImg,
  cargo: realIsoPlaneCargoImg,
  vip: realIsoPlaneVipImg,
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
  const src = PLANE_REAL_MAP[role] ?? realIsoPlanePassengerImg;

  if (!imgErr) {
    return (
      <div className={`relative flex items-center justify-center p-0.5 ${className}`}>
        <img
          src={src}
          alt={code}
          referrerPolicy="no-referrer"
          onError={() => setImgErr(true)}
          className="max-h-full max-w-full object-contain drop-shadow-[0_6px_10px_rgba(38,32,28,0.18)]"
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
  const src = AIRPORT_REAL_MAP[iata] ?? realIsoAirportDacImg;

  if (!imgErr) {
    return (
      <div className={`relative flex items-center justify-center p-1 ${className}`}>
        <img
          src={src}
          alt={`${iata} airport 3D architectural model`}
          referrerPolicy="no-referrer"
          onError={() => setImgErr(true)}
          className="max-h-full max-w-full object-contain drop-shadow-[0_10px_16px_rgba(38,32,28,0.2)]"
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
  const src = occupied ? realIsoStandOccupiedImg : realIsoStandEmptyImg;

  if (!err) {
    return (
      <div className={`relative flex items-center justify-center p-1 ${className}`}>
        <img
          src={src}
          alt="Airport Stand"
          referrerPolicy="no-referrer"
          onError={() => setErr(true)}
          className={`max-h-full max-w-full object-contain select-none transition-transform ${
            selected
              ? 'scale-[1.03] drop-shadow-[0_6px_12px_rgba(22,156,94,0.45)]'
              : 'scale-100 drop-shadow-[0_6px_10px_rgba(38,32,28,0.2)]'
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

export const NavDockIcon: React.FC<{
  section: NavSection;
  active?: boolean;
  className?: string;
}> = ({ section, active = false, className = 'h-7 w-7' }) => {
  switch (section) {
    case 'tower':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          {/* Radar waves */}
          <path
            d="M13 6.5C15.5 4.4 20.5 4.4 23 6.5"
            stroke={active ? '#F7CA44' : '#7DD3FC'}
            strokeWidth="2"
            strokeLinecap="round"
            opacity={active ? 1 : 0.75}
          />
          {/* Antenna */}
          <line x1="18" y1="7" x2="18" y2="11" stroke="#E2E8F0" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="18" cy="7" r="1.6" fill="#F7CA44" />
          {/* Control cab roof */}
          <path d="M9.5 12.5C9.5 11.4 10.4 10.5 11.5 10.5H24.5C25.6 10.5 26.5 11.4 26.5 12.5L25.5 14H10.5L9.5 12.5Z" fill="#CBD5E1" />
          {/* Glowing glass cab */}
          <path d="M10.5 14H25.5L23.5 19.5H12.5L10.5 14Z" fill={active ? '#F7CA44' : '#38BDF8'} />
          <path d="M13 14.8H23L22 18.2H14L13 14.8Z" fill={active ? '#FEF08A' : '#BAE6FD'} opacity="0.8" />
          {/* Tower shaft */}
          <path d="M14.5 19.5H21.5L22.5 30H13.5L14.5 19.5Z" fill="#E2E8F0" />
          <path d="M18 19.5H21.5L22.5 30H18V19.5Z" fill="#94A3B8" opacity="0.5" />
          {/* Base pad */}
          <rect x="10" y="29" width="16" height="3.2" rx="1.6" fill={active ? '#F7CA44' : '#64748B'} />
        </svg>
      );

    case 'ground_ops':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          {/* Gear wheel behind */}
          <circle cx="22.5" cy="14" r="6.5" fill={active ? '#34D399' : '#38BDF8'} opacity="0.92" />
          <circle cx="22.5" cy="14" r="2.7" fill="#10151D" />
          <path
            d="M22.5 5.8V7.8M22.5 20.2V22.2M14.3 14H16.3M28.7 14H30.7M16.7 8.2L18.1 9.6M26.9 18.4L28.3 19.8M28.3 8.2L26.9 9.6M18.1 18.4L16.7 19.8"
            stroke={active ? '#34D399' : '#38BDF8'}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          {/* Crisp golden wrench */}
          <path
            d="M19.8 18.2L10.4 27.6C9.4 28.6 7.8 28.6 6.8 27.6C5.8 26.6 5.8 25 6.8 24L16.2 14.6C15.8 13.1 16.2 11.4 17.4 10.2C18.8 8.8 20.9 8.5 22.6 9.3L19.8 12.1L22.3 14.6L25.1 11.8C25.9 13.5 25.6 15.6 24.2 17C23 18.2 21.3 18.6 19.8 18.2Z"
            fill="#F7CA44"
            stroke="#10151D"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <circle cx="9.2" cy="25.2" r="1.1" fill="#10151D" />
        </svg>
      );

    case 'fleet':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          {/* Sky badge accent */}
          <circle cx="18" cy="18" r="12.5" fill={active ? '#F7CA44' : '#38BDF8'} opacity={active ? 0.16 : 0.1} />
          {/* Tail & Wings */}
          <path
            d="M10.5 14L15 16L13.5 9L16 8.2L19.8 15.2L25.8 17.4C27.5 18 28.6 19.1 28.4 20.2C28.2 21.3 26.8 21.7 25 21.4L19.2 20.2L15.4 27.8L13 27.2L14.8 19.4L10.4 18.2L8.4 21L6.8 20.4L8.1 16.6L7.2 13L8.8 12.5L10.5 14Z"
            fill={active ? '#F7CA44' : '#E2E8F0'}
          />
          {/* Gold fuselage highlight */}
          <path
            d="M12.5 16.7L25.8 18.8C26.9 19 27.7 19.5 27.7 20.1C27.6 20.6 26.8 20.9 25.6 20.7L12.5 18.6V16.7Z"
            fill={active ? '#FEF08A' : '#F7CA44'}
          />
          {/* Wing accent */}
          <path d="M16 8.2L19.2 14.8L16.5 14.4L14.4 8.7L16 8.2Z" fill="#38BDF8" opacity="0.85" />
        </svg>
      );

    case 'facilities':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          {/* Terminal curved roof */}
          <path
            d="M5.5 16C9 10.8 13.5 9 18 9C22.5 9 27 10.8 30.5 16H5.5Z"
            fill={active ? '#F7CA44' : '#38BDF8'}
          />
          {/* Main concourse body */}
          <rect x="7" y="16" width="22" height="12.5" rx="2" fill="#E2E8F0" />
          {/* Side glass bays */}
          <rect x="9.2" y="18.2" width="4.2" height="4" rx="0.9" fill="#0EA5E9" />
          <rect x="22.6" y="18.2" width="4.2" height="4" rx="0.9" fill="#0EA5E9" />
          {/* Central atrium arch */}
          <path d="M15.2 28.5V19.6C15.2 18.7 15.9 18 16.8 18H19.2C20.1 18 20.8 18.7 20.8 19.6V28.5H15.2Z" fill="#F7CA44" />
          <rect x="16.5" y="19.5" width="3" height="3.2" rx="0.6" fill="#FEF9C3" />
          {/* Apron ground line */}
          <rect x="4.5" y="28.2" width="27" height="2.6" rx="1.3" fill={active ? '#F7CA44' : '#64748B'} />
        </svg>
      );

    case 'reports':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          {/* Ascending bars */}
          <rect x="6.5" y="20" width="5.5" height="9.5" rx="1.6" fill="#38BDF8" />
          <rect x="15.2" y="14.5" width="5.5" height="15" rx="1.6" fill="#34D399" />
          <rect x="24" y="9.5" width="5.5" height="20" rx="1.6" fill="#F7CA44" />
          {/* Trend line */}
          <path
            d="M8.5 15.5L17.5 10.5L26 6.2"
            stroke="#FFFFFF"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="8.5" cy="15.5" r="1.8" fill="#38BDF8" stroke="#FFFFFF" strokeWidth="1.2" />
          <circle cx="17.5" cy="10.5" r="1.8" fill="#34D399" stroke="#FFFFFF" strokeWidth="1.2" />
          <circle cx="26.2" cy="6.2" r="2" fill="#F7CA44" stroke="#FFFFFF" strokeWidth="1.2" />
        </svg>
      );

    default:
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <circle cx="18" cy="18" r="11" fill="#38BDF8" opacity="0.25" />
          <circle cx="18" cy="18" r="9.5" stroke="#38BDF8" strokeWidth="2" />
          <ellipse cx="18" cy="18" rx="4.5" ry="9.5" stroke="#F7CA44" strokeWidth="1.6" />
          <line x1="8.5" y1="18" x2="27.5" y2="18" stroke="#E2E8F0" strokeWidth="1.6" />
        </svg>
      );
  }
};

