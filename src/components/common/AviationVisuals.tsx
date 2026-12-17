import React, { useState } from 'react';
import { Plane, Radar, ShieldCheck, Sparkles, TowerControl, Users, Wrench } from 'lucide-react';
import { AircraftRole, GroundEquipmentId, NavSection } from '../../types/game';
import realIsoAirportDacImg from '../../assets/images/opt_airport_dac.webp';
import realIsoAirportKtmImg from '../../assets/images/opt_airport_ktm.webp';
import realIsoAirportDelImg from '../../assets/images/opt_airport_del.webp';
import realIsoAirportBkkImg from '../../assets/images/opt_airport_bkk.webp';
import realIsoAirportDxbImg from '../../assets/images/opt_airport_dxb.webp';
import realIsoAirportSinImg from '../../assets/images/opt_airport_sin.webp';
import realIsoAirportIstImg from '../../assets/images/opt_airport_ist.webp';
import realIsoAirportHndImg from '../../assets/images/opt_airport_hnd.webp';
import realIsoAirportLhrImg from '../../assets/images/opt_airport_lhr.webp';
import realIsoAirportJfkImg from '../../assets/images/opt_airport_jfk.webp';
import realIsoPlanePassengerImg from '../../assets/images/opt_plane_passenger.webp';
import realIsoPlaneCargoImg from '../../assets/images/opt_plane_cargo.webp';
import realIsoPlaneVipImg from '../../assets/images/opt_plane_vip.webp';
import groundCrewImg from '../../assets/images/opt_ground_crew.webp';
import gseGpuImg from '../../assets/images/opt_gse_gpu.webp';
import gseFuelImg from '../../assets/images/opt_gse_fuel.webp';
import gseLoaderImg from '../../assets/images/opt_gse_loader.webp';
import gseTugImg from '../../assets/images/opt_gse_tug.webp';
import runwayStripImg from '../../assets/images/opt_runway_strip.webp';
import realIsoStandEmptyImg from '../../assets/images/opt_stand_empty.webp';
import realIsoStandOccupiedImg from '../../assets/images/opt_stand_occupied.webp';
import menuHeroImg from '../../assets/images/opt_menu_hero.webp';
import directorPortraitImg from '../../assets/images/opt_director_portrait.webp';
import victoryEmblemImg from '../../assets/images/opt_victory_emblem.webp';

const AIRPORT_REAL_MAP: Record<string, string> = {
  DAC: realIsoAirportDacImg,
  KTM: realIsoAirportKtmImg,
  DEL: realIsoAirportDelImg,
  BKK: realIsoAirportBkkImg,
  DXB: realIsoAirportDxbImg,
  SIN: realIsoAirportSinImg,
  IST: realIsoAirportIstImg,
  HND: realIsoAirportHndImg,
  LHR: realIsoAirportLhrImg,
  JFK: realIsoAirportJfkImg,
};

const PLANE_REAL_MAP: Record<AircraftRole, string> = {
  passenger: realIsoPlanePassengerImg,
  cargo: realIsoPlaneCargoImg,
  vip: realIsoPlaneVipImg,
};

const PRELOAD_CACHE = new Map<string, HTMLImageElement>();

export function preloadAllAviationImages(extraUrls: string[] = []): void {
  if (typeof window === 'undefined' || typeof Image === 'undefined') return;
  const urls = [
    ...Object.values(AIRPORT_REAL_MAP),
    ...Object.values(PLANE_REAL_MAP),
    groundCrewImg,
    gseGpuImg,
    gseFuelImg,
    gseLoaderImg,
    gseTugImg,
    runwayStripImg,
    realIsoStandEmptyImg,
    realIsoStandOccupiedImg,
    menuHeroImg,
    directorPortraitImg,
    victoryEmblemImg,
    ...extraUrls,
  ];
  for (const url of urls) {
    if (!url || PRELOAD_CACHE.has(url)) continue;
    const img = new Image();
    img.decoding = 'sync';
    img.loading = 'eager';
    img.src = url;
    PRELOAD_CACHE.set(url, img);
    if (typeof img.decode === 'function') {
      img.decode().catch(() => {});
    }
  }
}

preloadAllAviationImages();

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
  const [erroredSrc, setErroredSrc] = useState<string | null>(null);
  const src = PLANE_REAL_MAP[role] ?? realIsoPlanePassengerImg;

  if (erroredSrc !== src) {
    return (
      <div className={`relative flex items-center justify-center p-0.5 ${className}`}>
        <img
          key={src}
          src={src}
          alt={code}
          loading="eager"
          decoding="sync"
          referrerPolicy="no-referrer"
          onError={() => setErroredSrc(src)}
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
  const [erroredSrc, setErroredSrc] = useState<string | null>(null);
  const src = AIRPORT_REAL_MAP[iata] ?? realIsoAirportDacImg;

  if (erroredSrc !== src) {
    return (
      <div className={`relative flex items-center justify-center p-1 ${className}`}>
        <img
          key={src}
          src={src}
          alt={`${iata} airport 3D architectural model`}
          loading="eager"
          decoding="sync"
          referrerPolicy="no-referrer"
          onError={() => setErroredSrc(src)}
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
      loading="eager"
      decoding="sync"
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
  const [erroredSrc, setErroredSrc] = useState<string | null>(null);
  const src = GSE_IMAGE_MAP[id];
  if (!src || erroredSrc === src) {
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
      key={src}
      src={src}
      alt={alt}
      loading="eager"
      decoding="sync"
      onError={() => setErroredSrc(src)}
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
          loading="eager"
          decoding="sync"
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
  const [erroredSrc, setErroredSrc] = useState<string | null>(null);
  const src = occupied ? realIsoStandOccupiedImg : realIsoStandEmptyImg;

  if (erroredSrc !== src) {
    return (
      <div className={`relative flex items-center justify-center p-1 ${className}`}>
        <img
          key={src}
          src={src}
          alt="Airport Stand"
          loading="eager"
          decoding="sync"
          referrerPolicy="no-referrer"
          onError={() => setErroredSrc(src)}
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

interface AirlineLogoPart {
  text: string;
  color: string;
  className?: string;
}

const AIRLINE_BRAND_PARTS: Record<string, AirlineLogoPart[]> = {
  'My Airline': [
    { text: 'My Airline', color: '#F7CA44', className: 'font-display font-extrabold tracking-tight' },
  ],
  'Biman Bangladesh Airlines': [
    { text: 'Biman ', color: '#2EE59D', className: 'font-display font-extrabold tracking-tight' },
    { text: 'Bangladesh', color: '#FF5C6C', className: 'font-display font-bold tracking-tight' },
    { text: ' Airlines', color: '#A7F3D0', className: 'font-display font-semibold' },
  ],
  'US-Bangla Airlines': [
    { text: 'US-', color: '#F8FAFC', className: 'font-display font-extrabold tracking-tight' },
    { text: 'Bangla', color: '#38BDF8', className: 'font-display font-extrabold tracking-tight' },
    { text: ' Airlines', color: '#FACC15', className: 'font-display font-semibold' },
  ],
  Emirates: [
    { text: 'Emirates', color: '#FF4D58', className: 'font-serif font-bold tracking-wide' },
  ],
  'Emirates SkyCargo': [
    { text: 'Emirates', color: '#FF4D58', className: 'font-serif font-bold tracking-wide' },
    { text: ' SkyCargo', color: '#F7CA44', className: 'font-display font-bold tracking-tight' },
  ],
  'Qatar Airways': [
    { text: 'QATAR', color: '#F472B6', className: 'font-serif font-extrabold tracking-wider' },
    { text: ' AIRWAYS', color: '#FBCFE8', className: 'font-display font-semibold tracking-wider' },
  ],
  'Qatar Airways Cargo': [
    { text: 'QATAR', color: '#F472B6', className: 'font-serif font-extrabold tracking-wider' },
    { text: ' CARGO', color: '#FDE68A', className: 'font-display font-bold tracking-wider' },
  ],
  'Singapore Airlines': [
    { text: 'SINGAPORE', color: '#F7B500', className: 'font-serif font-extrabold tracking-wider' },
    { text: ' AIRLINES', color: '#E2E8F0', className: 'font-serif font-semibold tracking-wide' },
  ],
  'Turkish Airlines': [
    { text: 'TURKISH', color: '#FF4D5A', className: 'font-display font-black tracking-wider' },
    { text: ' AIRLINES', color: '#F8FAFC', className: 'font-display font-semibold tracking-wide' },
  ],
  'British Airways': [
    { text: 'BRITISH', color: '#60A5FA', className: 'font-display font-extrabold tracking-wider' },
    { text: ' AIRWAYS', color: '#FF5252', className: 'font-display font-bold tracking-wide' },
  ],
  Lufthansa: [
    { text: 'Lufthansa', color: '#FFAD00', className: 'font-display font-extrabold tracking-tight' },
  ],
  'Air India': [
    { text: 'AIR', color: '#FF4D4F', className: 'font-display font-black tracking-wider' },
    { text: ' INDIA', color: '#FB923C', className: 'font-display font-extrabold tracking-wider' },
  ],
  'Thai Airways': [
    { text: 'THAI', color: '#C084FC', className: 'font-serif font-black tracking-wider' },
    { text: ' Airways', color: '#F5B800', className: 'font-display font-semibold' },
  ],
  'ANA All Nippon Airways': [
    { text: 'ANA', color: '#00A0E9', className: 'font-display font-black tracking-wider' },
    { text: ' All Nippon', color: '#93C5FD', className: 'font-display font-semibold' },
  ],
  'DHL Express Cargo': [
    { text: 'DHL', color: '#FFCC00', className: 'font-display font-black italic tracking-tighter' },
    { text: ' Express Cargo', color: '#FF5252', className: 'font-display font-bold tracking-tight' },
  ],
  'FedEx Express': [
    { text: 'Fed', color: '#A855F7', className: 'font-display font-black tracking-tighter' },
    { text: 'Ex', color: '#FF6B00', className: 'font-display font-black tracking-tighter' },
    { text: ' Express', color: '#E2E8F0', className: 'font-display font-semibold tracking-tight' },
  ],
  'Antonov Airlines': [
    { text: 'ANTONOV', color: '#38BDF8', className: 'font-display font-black tracking-wider' },
    { text: ' Airlines', color: '#FFD500', className: 'font-display font-bold' },
  ],
};

export const AirlineBrandName: React.FC<{
  name: string;
  flightCode?: string;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}> = ({ name, flightCode, size = 'sm', className = '' }) => {
  const parts = AIRLINE_BRAND_PARTS[name] ?? [
    { text: name, color: '#E2E8F0', className: 'font-display font-bold' },
  ];
  const textSize =
    size === 'xs'
      ? 'text-[10.5px]'
      : size === 'md'
        ? 'text-[12.5px] sm:text-[13.5px]'
        : 'text-[11.5px]';
  const codeSize =
    size === 'md' ? 'text-[11.5px] sm:text-[12.5px] text-white/90' : 'text-[10.5px] text-white/70';

  return (
    <div className={`inline-flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 leading-snug no-underline ${className}`}>
      <span className={`${textSize} no-underline`}>
        {parts.map((part, idx) => (
          <span
            key={idx}
            className={`${part.className ?? ''} no-underline`}
            style={{ color: part.color, textDecoration: 'none' }}
          >
            {part.text}
          </span>
        ))}
      </span>
      {flightCode && (
        <span className={`font-mono font-bold shrink-0 no-underline ${codeSize}`}>
          · {flightCode}
        </span>
      )}
    </div>
  );
};



