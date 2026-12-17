import {
  getFacilityDef,
  getGroundEquipmentDef,
  getWorldAirportDef,
  WORLD_AIRPORTS,
} from '../data/airports';
import { AIRCRAFT_CATALOG, getAircraftModel } from '../data/fleet';
import {
  AirlineContractTier,
  AirportStarTier,
  GameState,
  GroundEquipmentId,
  IncomingFlightCard,
  OwnedAircraft,
  OwnedAirport,
  ShiftSummary,
  TransactionRecord,
} from '../types/game';
import {
  categoryIndex,
  computeAircraftShiftIncome,
  computeAircraftShiftUpkeep,
  computeAirportEconomics,
  computeAirportShiftPassiveIncome,
  computeAirportShiftUpkeep,
  computeCrewHireCost,
  computeEffectiveHandlingMinutes,
  computeFlightXpBreakdown,
  computeGateCategoryUpgradeCost,
  computeGateExpandCost,
  computeGateUnlockCostForNumber,
  CONTRACT_CYCLES_PER_TIER,
  DAILY_FREE_CREW_AMOUNT,
  DAILY_FREE_CREW_COOLDOWN_MS,
  findFreeCompatibleGate,
  getAirportContractProgress,
  getAirportFlightBonusMultiplier,
  getAirportGates,
  getAirportGatesCount,
  getAirportHandlingStats,
  getAirportLevelInfo,
  getAirportReputation,
  getDailyFreeCrewStatus,
  getEquipmentOwnedCount,
  getFlightContractKey,
  getHighestGateCategory,
  getNextGateCategory,
  getTotalXpForLevelStart,
  MAX_EQUIPMENT_PER_AIRPORT,
  MAX_PERMANENT_CREW,
  STAR_2_LEVEL,
  STAR_3_LEVEL,
} from './finance';
import { seededRand, uid } from './prng';

export const MS_PER_GAME_MINUTE = 60000;
export const RUNWAY_TRAVERSAL_MS = 12000;

export interface EngineResult {
  state: GameState;
  ok: boolean;
  messageBn: string;
  messageEn: string;
  shiftSummary?: ShiftSummary;
}

export interface DepartedFlightEvent {
  flight: IncomingFlightCard;
  airportId: string;
  onTime: boolean;
  earnedXp: number;
  newTier: AirlineContractTier;
  newCycles: number;
  completedTier: boolean;
  completedTierNum: AirlineContractTier;
  upgradedToStar?: AirportStarTier;
  newLevel: number;
}

const PASSENGER_AIRLINES = [
  { code: 'BG', bn: 'বিমান বাংলাদেশ এয়ারলাইনস', en: 'Biman Bangladesh Airlines' },
  { code: 'BS', bn: 'ইউএস-বাংলা এয়ারলাইনস', en: 'US-Bangla Airlines' },
  { code: 'EK', bn: 'এমিরেটস', en: 'Emirates' },
  { code: 'QR', bn: 'কাতার এয়ারওয়েজ', en: 'Qatar Airways' },
  { code: 'SQ', bn: 'সিঙ্গাপুর এয়ারলাইনস', en: 'Singapore Airlines' },
  { code: 'TK', bn: 'টার্কিশ এয়ারলাইনস', en: 'Turkish Airlines' },
  { code: 'BA', bn: 'ব্রিটিশ এয়ারওয়েজ', en: 'British Airways' },
  { code: 'LH', bn: 'লুফথানসা', en: 'Lufthansa' },
  { code: 'AI', bn: 'এয়ার ইন্ডিয়া', en: 'Air India' },
  { code: 'TG', bn: 'থাই এয়ারওয়েজ', en: 'Thai Airways' },
  { code: 'NH', bn: 'অল নিপ্পন এয়ারওয়েজ (ANA)', en: 'ANA All Nippon Airways' },
];

const CARGO_AIRLINES = [
  { code: 'D0', bn: 'ডিএইচএল এক্সপ্রেস কার্গো', en: 'DHL Express Cargo' },
  { code: 'FX', bn: 'ফেডেক্স এক্সপ্রেস', en: 'FedEx Express' },
  { code: 'QR', bn: 'কাতার এয়ারওয়েজ কার্গো', en: 'Qatar Airways Cargo' },
  { code: 'EK', bn: 'এমিরেটস স্কাইকার্গো', en: 'Emirates SkyCargo' },
];

const LEGACY_AIRLINE_REMAP: Record<string, { bn: string; en: string }> = {
  'Bengal Skyways': PASSENGER_AIRLINES[0],
  'Asia Jet': PASSENGER_AIRLINES[1],
  'Global Cargo Line': CARGO_AIRLINES[0],
  'SilkRoute Air': PASSENGER_AIRLINES[2],
  'Himalaya Wings': PASSENGER_AIRLINES[3],
  'Aero Express': PASSENGER_AIRLINES[4],
  'Classic Supreme Jet': { bn: 'ব্রিটিশ এয়ারওয়েজ', en: 'British Airways' },
  'Star Elite Airlines': { bn: 'সিঙ্গাপুর এয়ারলাইনস', en: 'Singapore Airlines' },
  'Titan Special Cargo': { bn: 'আন্তোনভ এয়ারলাইনস', en: 'Antonov Airlines' },
  'Royal Global Charter': { bn: 'লুফথানসা', en: 'Lufthansa' },
};

const UNIQUE_ARRIVAL_POOL = [
  {
    code: 'CONC-X',
    flightPrefix: 'BA',
    nameBn: 'কনকর্ড ভিআইপি চার্টার',
    nameEn: 'British Airways Concorde VIP',
    airlineBn: 'ব্রিটিশ এয়ারওয়েজ',
    airlineEn: 'British Airways',
    role: 'vip' as const,
    category: 'C' as const,
    passengers: 92,
    cargoTons: 2,
    requiredCrew: 2,
    handlingMinutes: 3,
    requiredEquipment: ['fuel_truck', 'pushback_tug'] as GroundEquipmentId[],
  },
  {
    code: 'A350-ULR',
    flightPrefix: 'SQ',
    nameBn: 'সিঙ্গাপুর এয়ারলাইনস এ৩৫০-ইউএলআর',
    nameEn: 'Singapore Airlines A350-900ULR',
    airlineBn: 'সিঙ্গাপুর এয়ারলাইনস',
    airlineEn: 'Singapore Airlines',
    role: 'passenger' as const,
    category: 'D' as const,
    passengers: 280,
    cargoTons: 8,
    requiredCrew: 3,
    handlingMinutes: 4,
    requiredEquipment: ['gpu', 'fuel_truck', 'baggage_loader'] as GroundEquipmentId[],
  },
  {
    code: 'AN-124',
    flightPrefix: 'ADB',
    nameBn: 'আন্তোনভ এএন-১২৪ হেভি কার্গো',
    nameEn: 'Antonov AN-124 Cargo',
    airlineBn: 'আন্তোনভ এয়ারলাইনস',
    airlineEn: 'Antonov Airlines',
    role: 'cargo' as const,
    category: 'D' as const,
    passengers: 0,
    cargoTons: 110,
    requiredCrew: 3,
    handlingMinutes: 4.5,
    requiredEquipment: ['gpu', 'baggage_loader', 'pushback_tug'] as GroundEquipmentId[],
  },
  {
    code: 'B747-8i',
    flightPrefix: 'LH',
    nameBn: 'লুফথানসা বোয়িং ৭৪৭-৮আই',
    nameEn: 'Lufthansa Boeing 747-8i',
    airlineBn: 'লুফথানসা',
    airlineEn: 'Lufthansa',
    role: 'vip' as const,
    category: 'E' as const,
    passengers: 180,
    cargoTons: 12,
    requiredCrew: 3,
    handlingMinutes: 4.5,
    requiredEquipment: ['gpu', 'fuel_truck', 'pushback_tug'] as GroundEquipmentId[],
  },
];

const ORIGIN_IATAS = ['DAC', 'KTM', 'DEL', 'BKK', 'DXB', 'SIN', 'IST', 'HND', 'LHR', 'JFK'];

function createUniqueArrivalCard(
  shift: number,
  airport: OwnedAirport,
  rng: () => number
): IncomingFlightCard {
  const def = getWorldAirportDef(airport.id);
  const starMult = airport.starTier === 3 ? 2.8 : airport.starTier === 2 ? 1.75 : 1.0;
  const facilityMult = getAirportFlightBonusMultiplier(airport);
  const template =
    UNIQUE_ARRIVAL_POOL[Math.floor(rng() * UNIQUE_ARRIVAL_POOL.length)] ??
    UNIQUE_ARRIVAL_POOL[0];
  const originChoices = ORIGIN_IATAS.filter((c) => c !== airport.iata);
  const originIata = originChoices[Math.floor(rng() * originChoices.length)] ?? 'DXB';
  const grossPayout = Math.round(
    (def.baseFlightIncome * starMult * facilityMult * 3.4 + 1400) * (0.95 + rng() * 0.15)
  );
  const serviceCost = Math.round(grossPayout * 0.28);
  const netIncome = Math.max(600, grossPayout - serviceCost);
  const flightNum = 700 + Math.floor(rng() * 290);

  return {
    id: uid(`uniq_${shift}_${airport.iata}`),
    flightCode: `${template.flightPrefix}-${flightNum}`,
    airlineNameBn: template.airlineBn,
    airlineNameEn: template.airlineEn,
    aircraftCode: template.code,
    aircraftNameBn: template.nameBn,
    aircraftNameEn: template.nameEn,
    role: template.role,
    category: template.category,
    originIata,
    destinationIata: airport.iata,
    passengers: template.passengers,
    cargoTons: template.cargoTons,
    serviceCost,
    grossPayout,
    netIncome,
    isOwnFleet: false,
    requiredCrew: template.requiredCrew,
    handlingMinutes: template.handlingMinutes,
    requiredEquipment: [...template.requiredEquipment],
    handlingStatus: 'waiting_landing',
    contractKey: getFlightContractKey(template.airlineEn, template.code),
    isUniqueArrival: true,
  };
}

const AUTO_SHIFT_FLIGHTS_THRESHOLD = 5;

export function computeNextRandomArrivalDelayMs(
  airport: OwnedAirport,
  isCompletelyIdle: boolean
): number {
  const starScale = Math.max(0.72, 1 - (airport.starTier - 1) * 0.12);
  if (isCompletelyIdle) {
    return Math.round((4500 + Math.random() * 5500) * starScale);
  }
  const roll = Math.random();
  if (roll < 0.25) {
    // Quick back-to-back arrival wave
    return Math.round((4500 + Math.random() * 5000) * starScale);
  }
  if (roll < 0.8) {
    // Steady normal interval
    return Math.round((10500 + Math.random() * 10500) * starScale);
  }
  // Natural pause / breather in sky traffic
  return Math.round((22000 + Math.random() * 14000) * starScale);
}

function createSingleRandomIncomingFlight(
  shift: number,
  airport: OwnedAirport,
  aircraft: OwnedAircraft[],
  existingQueue: IncomingFlightCard[]
): IncomingFlightCard {
  const rng = Math.random;
  const rep = getAirportReputation(airport);
  const alreadyHasActiveUnique = existingQueue.some(
    (q) => q.isUniqueArrival && q.handlingStatus !== 'done'
  );
  if (rep >= 70 && !alreadyHasActiveUnique) {
    const uniqueChance = rep >= 85 ? 0.28 : 0.16;
    if (rng() < uniqueChance) {
      return createUniqueArrivalCard(shift, airport, rng);
    }
  }

  const def = getWorldAirportDef(airport.id);
  const starMult = airport.starTier === 3 ? 2.8 : airport.starTier === 2 ? 1.75 : 1.0;
  const facilityMult = getAirportFlightBonusMultiplier(airport);
  const highestGateIdx = categoryIndex(getHighestGateCategory(airport));
  const maxSpawnCatIdx = Math.min(6, highestGateIdx + 1);

  const exactModels = AIRCRAFT_CATALOG.filter(
    (m) => categoryIndex(m.category) <= highestGateIdx
  );
  const higherModels = AIRCRAFT_CATALOG.filter(
    (m) => categoryIndex(m.category) === maxSpawnCatIdx
  );

  const waitingFlights = existingQueue.filter((f) => f.handlingStatus === 'waiting_landing');
  const hasLandableWaiting = waitingFlights.some(
    (f) => categoryIndex(f.category) <= highestGateIdx
  );
  const hasLockedPreviewWaiting = waitingFlights.some(
    (f) => categoryIndex(f.category) > highestGateIdx
  );

  const assignedPlanes = aircraft.filter((p) => p.assignedAirportId === airport.id);
  const activeOwnCount = existingQueue.filter(
    (f) => f.isOwnFleet && f.handlingStatus !== 'done'
  ).length;
  const availableOwnPlanes = assignedPlanes.slice(activeOwnCount);

  let ownPlane: OwnedAircraft | null = null;
  if (availableOwnPlanes.length > 0 && rng() < 0.25) {
    ownPlane =
      availableOwnPlanes[Math.floor(rng() * availableOwnPlanes.length)] ?? null;
  }

  let model = ownPlane ? getAircraftModel(ownPlane.modelId) : null;
  if (!model) {
    const shouldAllowHigher =
      hasLandableWaiting &&
      !hasLockedPreviewWaiting &&
      higherModels.length > 0 &&
      rng() < 0.22;
    const pool = shouldAllowHigher
      ? higherModels
      : exactModels.length > 0
        ? exactModels
        : AIRCRAFT_CATALOG;
    model = pool[Math.floor(rng() * pool.length)] ?? AIRCRAFT_CATALOG[0];
  }

  const isOwnFleet = Boolean(ownPlane);
  const airlinePool =
    model.role === 'cargo' ? CARGO_AIRLINES : PASSENGER_AIRLINES;
  const airline = isOwnFleet
    ? { code: 'BG', bn: 'My Airline', en: 'My Airline' }
    : airlinePool[Math.floor(rng() * airlinePool.length)] ?? airlinePool[0];

  const originChoices = ORIGIN_IATAS.filter((c) => c !== airport.iata);
  const originIata = originChoices[Math.floor(rng() * originChoices.length)] ?? 'DAC';

  const catIdx = categoryIndex(model.category);
  const jitter = 0.9 + rng() * 0.2;
  const ownBonus = ownPlane ? 1.2 + (ownPlane.upgradeLevel - 1) * 0.18 : 1.0;
  const classPayoutMultiplier: Record<string, number> = {
    A: 0.72,
    B: 1.05,
    C: 2.0,
    D: 2.75,
    E: 3.6,
    F: 5.8,
    G: 8.5,
  };
  const classBonusAdd: Record<string, number> = {
    A: 0,
    B: 180,
    C: 850,
    D: 1350,
    E: 1950,
    F: 3600,
    G: 5800,
  };
  const categoryMult = classPayoutMultiplier[model.category] ?? 1 + catIdx * 0.45;
  const gearComplexityMult = 1 + model.requiredEquipment.length * 0.12;
  const grossPayout = Math.round(
    def.baseFlightIncome *
      starMult *
      facilityMult *
      ownBonus *
      categoryMult *
      gearComplexityMult *
      jitter +
      (classBonusAdd[model.category] ?? catIdx * 480)
  );
  const serviceCost = Math.round(grossPayout * 0.34);
  const netIncome = Math.max(180, grossPayout - serviceCost);

  const passengers =
    model.role === 'cargo'
      ? 0
      : Math.max(8, Math.round(model.passengersPerFlight * (0.72 + rng() * 0.25)));
  const cargoTons =
    model.role === 'cargo'
      ? Math.round(12 + (catIdx + 1) * 14 + rng() * 14)
      : Math.round(1 + rng() * 4);

  const flightNum = 100 + Math.floor(rng() * 890);

  return {
    id: uid(`flt_live_${airport.iata}`),
    flightCode: isOwnFleet ? `MY-${flightNum}` : `${airline.code}-${flightNum}`,
    airlineNameBn: airline.bn,
    airlineNameEn: airline.en,
    aircraftCode: model.code,
    aircraftNameBn: model.nameBn,
    aircraftNameEn: model.nameEn,
    role: model.role,
    category: model.category,
    originIata,
    destinationIata: airport.iata,
    passengers,
    cargoTons,
    serviceCost,
    grossPayout,
    netIncome,
    isOwnFleet,
    requiredCrew: model.requiredCrew,
    handlingMinutes: model.handlingMinutes,
    requiredEquipment: [...model.requiredEquipment],
    handlingStatus: 'waiting_landing',
    contractKey: getFlightContractKey(airline.en, model.code),
  };
}

function addTransaction(
  state: GameState,
  category: string,
  descriptionBn: string,
  descriptionEn: string,
  amount: number,
  balanceAfter: number
): TransactionRecord[] {
  const tx: TransactionRecord = {
    id: uid('tx'),
    shift: state.currentShift,
    category,
    descriptionBn,
    descriptionEn,
    amount: Math.round(amount),
    balanceAfter: Math.round(balanceAfter),
  };
  return [tx, ...state.transactions].slice(0, 120);
}

export function generateIncomingFlightsForAirport(
  shift: number,
  seed: number,
  airport: OwnedAirport,
  aircraft: OwnedAircraft[]
): IncomingFlightCard[] {
  const def = getWorldAirportDef(airport.id);
  const rng = seededRand(seed, shift * 37 + airport.id.charCodeAt(0) * 13);
  const starMult = airport.starTier === 3 ? 2.8 : airport.starTier === 2 ? 1.75 : 1.0;
  const facilityMult = getAirportFlightBonusMultiplier(airport);

  const gates = getAirportGates(airport);
  const highestGateIdx = categoryIndex(getHighestGateCategory(airport));
  const maxSpawnCatIdx = Math.min(6, highestGateIdx + 1);
  const count = Math.min(10, Math.max(3, gates.length + 2 + airport.starTier));
  const assignedPlanes = aircraft.filter((p) => p.assignedAirportId === airport.id);

  // Eligible aircraft match current unlocked gate categories (+ up to 1 category higher to motivate gate upgrades)
  const eligibleModels = AIRCRAFT_CATALOG.filter(
    (m) => categoryIndex(m.category) <= maxSpawnCatIdx
  );
  const exactModels = AIRCRAFT_CATALOG.filter(
    (m) => categoryIndex(m.category) <= highestGateIdx
  );

  const cards: IncomingFlightCard[] = [];
  for (let i = 0; i < count; i++) {
    const isOwnFleet = i < assignedPlanes.length;
    const ownPlane = isOwnFleet ? assignedPlanes[i] : null;

    let model = ownPlane
      ? getAircraftModel(ownPlane.modelId)
      : i === 0 && exactModels.length > 0
        ? exactModels[Math.floor(rng() * exactModels.length)]
        : eligibleModels[Math.floor(rng() * eligibleModels.length)] ?? AIRCRAFT_CATALOG[0];

    if (!ownPlane && i === 0 && gates.length === 1 && highestGateIdx === 0) {
      model = AIRCRAFT_CATALOG[0];
    }

    const airlinePool =
      model.role === 'cargo' ? CARGO_AIRLINES : PASSENGER_AIRLINES;
    const airline = isOwnFleet
      ? { code: 'BG', bn: 'My Airline', en: 'My Airline' }
      : airlinePool[Math.floor(rng() * airlinePool.length)] ?? airlinePool[0];

    const originChoices = ORIGIN_IATAS.filter((c) => c !== airport.iata);
    const originIata = originChoices[Math.floor(rng() * originChoices.length)] ?? 'DAC';

    const catIdx = categoryIndex(model.category);
    const jitter = 0.9 + rng() * 0.2;
    const ownBonus = ownPlane ? 1.2 + (ownPlane.upgradeLevel - 1) * 0.18 : 1.0;
    const classPayoutMultiplier: Record<string, number> = {
      A: 0.72,
      B: 1.05,
      C: 2.0,
      D: 2.75,
      E: 3.6,
      F: 5.8,
      G: 8.5,
    };
    const classBonusAdd: Record<string, number> = {
      A: 0,
      B: 180,
      C: 850,
      D: 1350,
      E: 1950,
      F: 3600,
      G: 5800,
    };
    const categoryMult = classPayoutMultiplier[model.category] ?? 1 + catIdx * 0.45;
    const gearComplexityMult = 1 + model.requiredEquipment.length * 0.12;
    const grossPayout = Math.round(
      def.baseFlightIncome *
        starMult *
        facilityMult *
        ownBonus *
        categoryMult *
        gearComplexityMult *
        jitter +
        (classBonusAdd[model.category] ?? catIdx * 480)
    );
    const serviceCost = Math.round(grossPayout * 0.34);
    const netIncome = Math.max(180, grossPayout - serviceCost);

    const passengers =
      model.role === 'cargo'
        ? 0
        : Math.max(8, Math.round(model.passengersPerFlight * (0.72 + rng() * 0.25)));
    const cargoTons =
      model.role === 'cargo'
        ? Math.round(12 + (catIdx + 1) * 14 + rng() * 14)
        : Math.round(1 + rng() * 4);

    const flightNum = 100 + ((shift * 19 + i * 23 + Math.floor(rng() * 40)) % 890);

    cards.push({
      id: uid(`flt_${shift}_${airport.iata}_${i}`),
      flightCode: isOwnFleet ? `MY-${flightNum}` : `${airline.code}-${flightNum}`,
      airlineNameBn: airline.bn,
      airlineNameEn: airline.en,
      aircraftCode: model.code,
      aircraftNameBn: model.nameBn,
      aircraftNameEn: model.nameEn,
      role: model.role,
      category: model.category,
      originIata,
      destinationIata: airport.iata,
      passengers,
      cargoTons,
      serviceCost,
      grossPayout,
      netIncome,
      isOwnFleet,
      requiredCrew: model.requiredCrew,
      handlingMinutes: model.handlingMinutes,
      requiredEquipment: [...model.requiredEquipment],
      handlingStatus: 'waiting_landing',
      contractKey: getFlightContractKey(airline.en, model.code),
    });
  }

  // Reputation-driven Unique Arrival chance
  const rep = getAirportReputation(airport);
  if (rep >= 70) {
    const uniqueChance = rep >= 85 ? 0.85 : rep >= 75 ? 0.6 : 0.4;
    if (rng() < uniqueChance) {
      const uniqueCard = createUniqueArrivalCard(shift, airport, rng);
      const replaceIdx = cards.findIndex((c) => !c.isOwnFleet);
      if (replaceIdx >= 0) {
        cards[cards.length - 1] = uniqueCard;
      } else {
        cards.push(uniqueCard);
      }
    }
  }

  return cards;
}

export function createNewGame(starterAirportId = 'DAC'): GameState {
  const starterDef =
    WORLD_AIRPORTS.find((a) => a.id === starterAirportId && a.isFreeStarter) ??
    WORLD_AIRPORTS[0];

  const seed = Math.floor(Math.random() * 900000) + 100000;

  const starterAirport: OwnedAirport = {
    id: starterDef.id,
    iata: starterDef.iata,
    starTier: 1,
    gatesLevel: 1,
    gates: [{ id: 'G1', number: 1, category: 'A' }],
    permanentCrew: 3,
    rentedCrew: 0,
    ownedEquipment: ['gpu', 'fuel_truck', 'baggage_loader', 'pushback_tug'],
    rentedEquipment: [],
    equipmentCounts: {
      gpu: 1,
      fuel_truck: 1,
      baggage_loader: 1,
      pushback_tug: 1,
    },
    facilitiesInstalled: [],
    flightsHandledTotal: 0,
    totalEarned: 0,
    unlockedAtShift: 1,
    xp: 0,
    reputation: 68,
    contractProgress: {},
  };

  const starterModel = getAircraftModel('cessna_prop');
  const starterPlane: OwnedAircraft = {
    id: uid('plane'),
    modelId: starterModel.id,
    registration: `S2-${starterDef.iata}01`,
    assignedAirportId: starterAirport.id,
    purchasePrice: starterModel.purchasePrice,
    currentValue: Math.round(starterModel.purchasePrice * 0.78),
    upgradeLevel: 1,
    totalFlightsCompleted: 0,
  };

  const initialFlights = generateIncomingFlightsForAirport(
    1,
    seed,
    starterAirport,
    [starterPlane]
  );

  const startingCash = 1800;

  const baseState: GameState = {
    gameId: uid('woa'),
    seed,
    currentShift: 1,
    cash: startingCash,
    activeAirportId: starterAirport.id,
    dailyFreeCrewCount: 0,
    dailyFreeCrewFlightId: null,
    dailyFreeCrewResetAt: Date.now() + DAILY_FREE_CREW_COOLDOWN_MS,
    airports: [starterAirport],
    aircraft: [starterPlane],
    incomingFlights: initialFlights,
    queuesByAirport: {
      [starterAirport.id]: initialFlights,
    },
    nextArrivalAtByAirport: {
      [starterAirport.id]: Date.now() + 9000,
    },
    handledFlightIdsThisShift: [],
    shiftHandlingProfit: 0,
    shiftFlightsCount: 0,
    shiftPassengersCount: 0,
    transactions: [],
    shiftHistory: [],
    empireCompleted: false,
    continueSandbox: false,
  };

  baseState.transactions = addTransaction(
    baseState,
    'Start',
    `${starterDef.nameBn} (${starterDef.iata}) চালু`,
    `Launched ${starterDef.nameEn} (${starterDef.iata})`,
    startingCash,
    startingCash
  );

  return baseState;
}

export function normalizeGameState(raw: GameState): GameState {
  const airports: OwnedAirport[] = raw.airports.map((ap) => {
    const ownedArr = Array.isArray(ap.ownedEquipment) ? ap.ownedEquipment : [];
    const existingCounts = ap.equipmentCounts ?? {};
    const equipmentCounts: Record<GroundEquipmentId, number> = {
      gpu:
        typeof existingCounts.gpu === 'number'
          ? existingCounts.gpu
          : ownedArr.includes('gpu')
            ? 1
            : 0,
      fuel_truck:
        typeof existingCounts.fuel_truck === 'number'
          ? existingCounts.fuel_truck
          : ownedArr.includes('fuel_truck')
            ? 1
            : 0,
      baggage_loader:
        typeof existingCounts.baggage_loader === 'number'
          ? existingCounts.baggage_loader
          : ownedArr.includes('baggage_loader')
            ? 1
            : 0,
      pushback_tug:
        typeof existingCounts.pushback_tug === 'number'
          ? existingCounts.pushback_tug
          : ownedArr.includes('pushback_tug')
            ? 1
            : 0,
    };
    const gates =
      Array.isArray(ap.gates) && ap.gates.length > 0
        ? ap.gates
        : [{ id: 'G1', number: 1, category: 'A' as const }];
    return {
      ...ap,
      gates,
      gatesLevel: gates.length,
      permanentCrew:
        typeof ap.permanentCrew === 'number' ? Math.max(3, ap.permanentCrew) : 3,
      rentedCrew: 0,
      ownedEquipment: ownedArr,
      rentedEquipment: [],
      equipmentCounts,
      facilitiesInstalled: Array.isArray(ap.facilitiesInstalled)
        ? ap.facilitiesInstalled
        : [],
      xp: typeof ap.xp === 'number' && Number.isFinite(ap.xp) ? Math.max(0, ap.xp) : 0,
      reputation:
        typeof ap.reputation === 'number' && Number.isFinite(ap.reputation)
          ? Math.max(0, Math.min(100, ap.reputation))
          : 68,
      contractProgress:
        ap.contractProgress && typeof ap.contractProgress === 'object'
          ? ap.contractProgress
          : {},
    };
  });

  const handledSet = new Set(raw.handledFlightIdsThisShift ?? []);
  const normalizeFlight = (f: IncomingFlightCard): IncomingFlightCard => {
    const model =
      AIRCRAFT_CATALOG.find((m) => m.code === f.aircraftCode) ?? AIRCRAFT_CATALOG[0];
    const status =
      f.handlingStatus ?? (handledSet.has(f.id) ? 'done' : 'queued');
    const remappedAirline = LEGACY_AIRLINE_REMAP[f.airlineNameEn];
    const airlineNameBn = remappedAirline ? remappedAirline.bn : f.airlineNameBn;
    const airlineNameEn = remappedAirline ? remappedAirline.en : f.airlineNameEn;
    return {
      ...f,
      airlineNameBn,
      airlineNameEn,
      category: f.category ?? model.category,
      requiredCrew: typeof f.requiredCrew === 'number' ? f.requiredCrew : model.requiredCrew,
      handlingMinutes:
        typeof f.handlingMinutes === 'number' ? f.handlingMinutes : model.handlingMinutes,
      requiredEquipment: Array.isArray(f.requiredEquipment)
        ? f.requiredEquipment
        : [...model.requiredEquipment],
      handlingStatus: status,
      contractKey: f.contractKey ?? getFlightContractKey(airlineNameEn, f.aircraftCode),
    };
  };

  const queuesByAirport: Record<string, IncomingFlightCard[]> = {};
  if (raw.queuesByAirport && typeof raw.queuesByAirport === 'object') {
    for (const ap of airports) {
      const q = raw.queuesByAirport[ap.id];
      queuesByAirport[ap.id] = Array.isArray(q)
        ? q.map(normalizeFlight).filter((f) => f.handlingStatus !== 'done')
        : generateIncomingFlightsForAirport(raw.currentShift, raw.seed, ap, raw.aircraft);
    }
  } else {
    for (const ap of airports) {
      if (ap.id === raw.activeAirportId && Array.isArray(raw.incomingFlights)) {
        queuesByAirport[ap.id] = raw.incomingFlights
          .map(normalizeFlight)
          .filter((f) => f.handlingStatus !== 'done');
      } else {
        queuesByAirport[ap.id] = generateIncomingFlightsForAirport(
          raw.currentShift,
          raw.seed,
          ap,
          raw.aircraft
        );
      }
    }
  }

  const nextArrivalAtByAirport: Record<string, number> = {};
  const existingSchedule =
    raw.nextArrivalAtByAirport && typeof raw.nextArrivalAtByAirport === 'object'
      ? raw.nextArrivalAtByAirport
      : {};
  const nowTs = Date.now();
  for (const ap of airports) {
    const val = existingSchedule[ap.id];
    nextArrivalAtByAirport[ap.id] =
      typeof val === 'number' && Number.isFinite(val)
        ? val
        : nowTs + computeNextRandomArrivalDelayMs(ap, (queuesByAirport[ap.id] ?? []).length === 0);
  }

  const activeQueue = queuesByAirport[raw.activeAirportId] ?? [];

  return {
    ...raw,
    dailyFreeCrewCount:
      typeof raw.dailyFreeCrewCount === 'number' ? raw.dailyFreeCrewCount : 0,
    dailyFreeCrewFlightId: raw.dailyFreeCrewFlightId ?? null,
    dailyFreeCrewResetAt:
      typeof raw.dailyFreeCrewResetAt === 'number'
        ? raw.dailyFreeCrewResetAt
        : Date.now() + DAILY_FREE_CREW_COOLDOWN_MS,
    airports,
    queuesByAirport,
    nextArrivalAtByAirport,
    incomingFlights: activeQueue,
  };
}

export function findFreeRunwayIndex(
  airportId: string,
  queue: IncomingFlightCard[]
): number | null {
  const def = getWorldAirportDef(airportId);
  const occupied = new Set<number>();
  for (const f of queue) {
    if (
      f.handlingStatus === 'runway_landing' ||
      f.handlingStatus === 'runway_takeoff'
    ) {
      occupied.add(f.assignedRunwayIndex ?? 0);
    }
  }
  for (let i = 0; i < def.runwaysCount; i++) {
    if (!occupied.has(i)) return i;
  }
  return null;
}

export function landFlight(
  state: GameState,
  flightId: string,
  preferredGateId?: string,
  now = Date.now()
): EngineResult {
  const activeAp =
    state.airports.find((a) => a.id === state.activeAirportId) ?? state.airports[0];
  const queue = state.queuesByAirport[activeAp.id] ?? state.incomingFlights;
  const flight = queue.find((f) => f.id === flightId);

  if (!flight) {
    return { state, ok: false, messageBn: 'ফ্লাইট পাওয়া যায়নি।', messageEn: 'Flight not found.' };
  }
  if (flight.handlingStatus !== 'waiting_landing') {
    return { state, ok: false, messageBn: 'বিমান ইতিমধ্যে অবতরণ করেছে।', messageEn: 'Flight already landed.' };
  }

  const runwayIdx = findFreeRunwayIndex(activeAp.id, queue);
  if (runwayIdx === null) {
    return {
      state,
      ok: false,
      messageBn: 'রানওয়ে এখন ব্যস্ত — বিমানটি পার হওয়া পর্যন্ত অপেক্ষা করুন।',
      messageEn: 'Runway occupied — wait until the current aircraft clears the runway.',
    };
  }

  const { gate, hasAnyCompatible } = findFreeCompatibleGate(
    activeAp,
    queue,
    flight.category,
    preferredGateId
  );
  if (!hasAnyCompatible) {
    return {
      state,
      ok: false,
      messageBn: `ক্যাটাগরি ${flight.category} গেট প্রয়োজন! গেট আপগ্রেড করুন।`,
      messageEn: `Needs Cat ${flight.category} Gate! Upgrade a gate first.`,
    };
  }
  if (!gate) {
    return {
      state,
      ok: false,
      messageBn: `ক্যাটাগরি ${flight.category}+ গেট এই মুহূর্তে ব্যস্ত।`,
      messageEn: `Cat ${flight.category}+ gates are currently busy.`,
    };
  }

  const scheduledDepartureAt =
    now +
    RUNWAY_TRAVERSAL_MS +
    Math.round(flight.handlingMinutes * MS_PER_GAME_MINUTE) +
    75000;

  const nextQueue = queue.map((f) =>
    f.id === flightId
      ? {
          ...f,
          handlingStatus: 'runway_landing' as const,
          assignedGateId: gate.id,
          assignedRunwayIndex: runwayIdx,
          runwayStartedAt: now,
          runwayEndsAt: now + RUNWAY_TRAVERSAL_MS,
          scheduledDepartureAt: f.scheduledDepartureAt ?? scheduledDepartureAt,
        }
      : f
  );

  return {
    state: {
      ...state,
      incomingFlights: nextQueue,
      queuesByAirport: {
        ...state.queuesByAirport,
        [activeAp.id]: nextQueue,
      },
    },
    ok: true,
    messageBn: `${flight.aircraftCode} রানওয়ে-${runwayIdx + 1}-এ ল্যান্ড করছে → স্ট্যান্ড G${gate.number}`,
    messageEn: `${flight.aircraftCode} landing on Runway-${runwayIdx + 1} → Stand G${gate.number}`,
  };
}

export function startFlightHandling(
  state: GameState,
  flightId: string,
  now = Date.now()
): EngineResult {
  const activeAp =
    state.airports.find((a) => a.id === state.activeAirportId) ?? state.airports[0];
  const queue = state.queuesByAirport[activeAp.id] ?? state.incomingFlights;
  const flight = queue.find((f) => f.id === flightId);

  if (!flight) {
    return { state, ok: false, messageBn: 'ফ্লাইট পাওয়া যায়নি।', messageEn: 'Flight not found.' };
  }
  if (flight.handlingStatus === 'waiting_landing') {
    return {
      state,
      ok: false,
      messageBn: 'প্রথমে রানওয়ে থেকে বিমানটি ল্যান্ডিং করান।',
      messageEn: 'Land the aircraft on the runway first.',
    };
  }
  if (flight.handlingStatus === 'runway_landing') {
    return {
      state,
      ok: false,
      messageBn: 'বিমানটি রানওয়ে দিয়ে স্ট্যান্ডে আসছে — একটু অপেক্ষা করুন।',
      messageEn: 'Aircraft is taxiing on the runway to the stand.',
    };
  }
  if (flight.handlingStatus === 'runway_takeoff') {
    return {
      state,
      ok: false,
      messageBn: 'বিমানটি রানওয়ে দিয়ে টেক অফ করছে।',
      messageEn: 'Aircraft is taking off on the runway.',
    };
  }
  if (flight.handlingStatus === 'waiting_takeoff') {
    return {
      state,
      ok: false,
      messageBn: 'হ্যান্ডলিং শেষ — এখন টেক অফের জন্য প্রস্তুত।',
      messageEn: 'Handling done — ready for takeoff.',
    };
  }
  if (flight.handlingStatus === 'done') {
    return { state, ok: false, messageBn: 'ইতিমধ্যে সম্পন্ন হয়েছে।', messageEn: 'Already completed.' };
  }
  if (flight.handlingStatus === 'handling') {
    return { state, ok: false, messageBn: 'হ্যান্ডলিং চলছে।', messageEn: 'Handling in progress.' };
  }

  const gates = getAirportGates(activeAp);
  const preAssignedGate = flight.assignedGateId
    ? gates.find((g) => g.id === flight.assignedGateId) ?? null
    : null;

  let gate = preAssignedGate;
  if (!gate) {
    const res = findFreeCompatibleGate(activeAp, queue, flight.category);
    if (!res.hasAnyCompatible) {
      return {
        state,
        ok: false,
        messageBn: `ক্যাটাগরি ${flight.category} গেট প্রয়োজন! গেট আপগ্রেড করুন।`,
        messageEn: `Needs Cat ${flight.category} Gate! Upgrade a gate first.`,
      };
    }
    if (!res.gate) {
      return {
        state,
        ok: false,
        messageBn: `ক্যাটাগরি ${flight.category}+ গেট এই মুহূর্তে ব্যস্ত।`,
        messageEn: `Cat ${flight.category}+ gates are currently busy.`,
      };
    }
    gate = res.gate;
  }

  const { freeCrew } = getAirportHandlingStats(activeAp, queue);
  const dailyStatus = getDailyFreeCrewStatus(state, now);
  const hasDailyFree = dailyStatus.availableCount > 0 && !dailyStatus.inUseFlightId;

  let usesDailyFreeCrew = false;
  if (freeCrew < flight.requiredCrew) {
    if (hasDailyFree && freeCrew + dailyStatus.availableCount >= flight.requiredCrew) {
      usesDailyFreeCrew = true;
    } else {
      return {
        state,
        ok: false,
        messageBn: `পর্যাপ্ত ক্রু নেই! প্রয়োজন ${flight.requiredCrew}, ফ্রি আছে ${freeCrew}। গেট আনলক বা ক্রু নিয়োগ করুন।`,
        messageEn: `Not enough crew! Need ${flight.requiredCrew}, free ${freeCrew}. Unlock a gate or hire crew.`,
      };
    }
  }

  if (state.cash < flight.serviceCost) {
    return {
      state,
      ok: false,
      messageBn: `গ্রাউন্ড সার্ভিসিংয়ের জন্য $${flight.serviceCost.toLocaleString()} প্রয়োজন।`,
      messageEn: `Need $${flight.serviceCost.toLocaleString()} for ground servicing.`,
    };
  }

  const effectiveMinutes = computeEffectiveHandlingMinutes(
    activeAp,
    flight.handlingMinutes,
    flight.requiredEquipment
  );
  const durationMs = Math.round(effectiveMinutes * MS_PER_GAME_MINUTE);
  const nextCash = Math.round(state.cash - flight.serviceCost);

  const nextQueue = queue.map((f) =>
    f.id === flightId
      ? {
          ...f,
          handlingStatus: 'handling' as const,
          assignedGateId: gate.id,
          usesDailyFreeCrew,
          handlingStartedAt: now,
          handlingEndsAt: now + durationMs,
          scheduledDepartureAt:
            f.scheduledDepartureAt ??
            now + Math.round(f.handlingMinutes * MS_PER_GAME_MINUTE) + 75000,
        }
      : f
  );

  return {
    state: {
      ...state,
      cash: nextCash,
      dailyFreeCrewCount: usesDailyFreeCrew ? 0 : dailyStatus.availableCount,
      dailyFreeCrewFlightId: usesDailyFreeCrew
        ? flightId
        : (state.dailyFreeCrewFlightId ?? null),
      dailyFreeCrewResetAt: usesDailyFreeCrew ? 0 : dailyStatus.resetAt,
      incomingFlights: nextQueue,
      queuesByAirport: {
        ...state.queuesByAirport,
        [activeAp.id]: nextQueue,
      },
      transactions: addTransaction(
        state,
        'Ground Dispatch',
        `${flight.flightCode} · গেট ${gate.number} (Cat ${gate.category})`,
        `${flight.flightCode} · Gate ${gate.number} (Cat ${gate.category})`,
        -flight.serviceCost,
        nextCash
      ),
    },
    ok: true,
    messageBn: `${flight.flightCode} গেট ${gate.number}-এ হ্যান্ডলিং শুরু (${effectiveMinutes} মিনিট)`,
    messageEn: `${flight.flightCode} handling at Gate ${gate.number} (${effectiveMinutes} min)`,
  };
}

export function tickFlightHandling(
  state: GameState,
  now = Date.now()
): {
  state: GameState;
  completedFlights: IncomingFlightCard[];
  landedFlights: IncomingFlightCard[];
  autoStartedFlights: IncomingFlightCard[];
  departedFlights: IncomingFlightCard[];
  departedEvents: DepartedFlightEvent[];
  uniqueArrivals: IncomingFlightCard[];
  arrivedFlights: Array<{ airportId: string; flight: IncomingFlightCard }>;
  autoShiftRollovers: Array<{
    shift: number;
    netProfit: number;
    justCompletedEmpire: boolean;
  }>;
} | null {
  const completedFlights: IncomingFlightCard[] = [];
  const landedFlights: IncomingFlightCard[] = [];
  const autoStartedFlights: IncomingFlightCard[] = [];
  const departedFlights: IncomingFlightCard[] = [];
  const departedEvents: DepartedFlightEvent[] = [];
  const uniqueArrivals: IncomingFlightCard[] = [];
  const arrivedFlights: Array<{ airportId: string; flight: IncomingFlightCard }> = [];
  const autoShiftRollovers: Array<{
    shift: number;
    netProfit: number;
    justCompletedEmpire: boolean;
  }> = [];
  const newlyLandedRefs: Array<{ apId: string; flightId: string }> = [];
  let changed = false;

  const nextQueuesByAirport: Record<string, IncomingFlightCard[]> = {
    ...state.queuesByAirport,
  };
  const nextArrivalAtByAirport: Record<string, number> = {
    ...(state.nextArrivalAtByAirport ?? {}),
  };

  let nextDailyFreeCrewCount =
    typeof state.dailyFreeCrewCount === 'number'
      ? state.dailyFreeCrewCount
      : DAILY_FREE_CREW_AMOUNT;
  let nextDailyFreeCrewFlightId = state.dailyFreeCrewFlightId ?? null;
  let nextDailyFreeCrewResetAt = state.dailyFreeCrewResetAt ?? 0;

  let nextCash = state.cash;
  let nextHandledIds = [...state.handledFlightIdsThisShift];
  let nextShiftHandlingProfit = state.shiftHandlingProfit;
  let nextShiftFlightsCount = state.shiftFlightsCount;
  let nextShiftPassengersCount = state.shiftPassengersCount;
  let nextTransactions = state.transactions;
  let nextAirports = state.airports;

  for (const apId of Object.keys(nextQueuesByAirport)) {
    const queue = nextQueuesByAirport[apId] ?? [];
    let queueChanged = false;
    let spawnedMidShiftUnique: IncomingFlightCard | null = null;
    const updatedQueue = queue.map((flt) => {
      if (
        flt.handlingStatus === 'runway_landing' &&
        typeof flt.runwayEndsAt === 'number' &&
        now >= flt.runwayEndsAt
      ) {
        changed = true;
        queueChanged = true;
        newlyLandedRefs.push({ apId, flightId: flt.id });
        return {
          ...flt,
          handlingStatus: 'queued' as const,
          assignedRunwayIndex: undefined,
          runwayStartedAt: undefined,
          runwayEndsAt: undefined,
        };
      }

      if (
        flt.handlingStatus === 'handling' &&
        typeof flt.handlingEndsAt === 'number' &&
        now >= flt.handlingEndsAt
      ) {
        changed = true;
        queueChanged = true;
        completedFlights.push(flt);

        if (flt.usesDailyFreeCrew || nextDailyFreeCrewFlightId === flt.id) {
          nextDailyFreeCrewFlightId = null;
          nextDailyFreeCrewCount = 0;
          nextDailyFreeCrewResetAt = now + DAILY_FREE_CREW_COOLDOWN_MS;
        }

        return {
          ...flt,
          handlingStatus: 'waiting_takeoff' as const,
          assignedGateId: undefined,
        };
      }

      if (
        flt.handlingStatus === 'runway_takeoff' &&
        typeof flt.runwayEndsAt === 'number' &&
        now >= flt.runwayEndsAt
      ) {
        changed = true;
        queueChanged = true;
        departedFlights.push(flt);

        nextCash = Math.round(nextCash + flt.grossPayout);
        if (!nextHandledIds.includes(flt.id)) {
          nextHandledIds = [...nextHandledIds, flt.id];
        }
        nextShiftHandlingProfit += flt.netIncome;
        nextShiftFlightsCount += 1;
        nextShiftPassengersCount += flt.passengers;

        const targetAp = nextAirports.find((ap) => ap.id === apId);
        if (targetAp) {
          const onTime = flt.departedOnTime !== false;
          const cKey =
            flt.contractKey ?? getFlightContractKey(flt.airlineNameEn, flt.aircraftCode);
          const currentContract = getAirportContractProgress(targetAp, cKey);
          const currentRep = getAirportReputation(targetAp);

          let earnedXp = 0;
          let nextTier: AirlineContractTier = currentContract.tier;
          let nextCycles = currentContract.cycles;
          let completedTier = false;
          const completedTierNum = currentContract.tier;
          let nextRep = currentRep;

          if (onTime) {
            const xpCalc = computeFlightXpBreakdown(
              currentContract.tier,
              flt.category,
              Boolean(flt.isUniqueArrival)
            );
            const incremented = currentContract.cycles + 1;
            completedTier = incremented >= CONTRACT_CYCLES_PER_TIER;
            earnedXp =
              xpCalc.perFlightXp +
              (completedTier ? xpCalc.tierCompletionBonusXp : 0) +
              xpCalc.uniqueBonusXp;
            nextTier =
              completedTier && currentContract.tier < 5
                ? ((currentContract.tier + 1) as AirlineContractTier)
                : currentContract.tier;
            nextCycles = completedTier ? 0 : incremented;
            nextRep = Math.min(100, currentRep + (flt.isUniqueArrival ? 4 : 3));
          } else {
            nextRep = Math.max(25, currentRep - 4);
          }

          const nextXp = (targetAp.xp ?? 0) + earnedXp;
          const updatedDraft: OwnedAirport = {
            ...targetAp,
            flightsHandledTotal: targetAp.flightsHandledTotal + 1,
            totalEarned: targetAp.totalEarned + flt.netIncome,
            xp: nextXp,
            reputation: nextRep,
            contractProgress: {
              ...(targetAp.contractProgress ?? {}),
              [cKey]: { tier: nextTier, cycles: nextCycles },
            },
          };
          const lvlInfo = getAirportLevelInfo(updatedDraft);
          let upgradedToStar: AirportStarTier | undefined;
          if (lvlInfo.targetStarTier > updatedDraft.starTier) {
            upgradedToStar = lvlInfo.targetStarTier;
            updatedDraft.starTier = lvlInfo.targetStarTier;
            const apDef = getWorldAirportDef(apId);
            const starLabelBn =
              upgradedToStar === 2 ? '২-স্টার রিজিয়নাল' : '৩-স্টার আন্তর্জাতিক';
            const starLabelEn =
              upgradedToStar === 2 ? '2-Star Regional' : '3-Star International';
            nextTransactions = [
              {
                id: uid('tx'),
                shift: state.currentShift,
                category: 'Airport Upgrade',
                descriptionBn: `${apDef.nameBn} (${apDef.iata}) → ${starLabelBn} (XP)`,
                descriptionEn: `${apDef.nameEn} (${apDef.iata}) → ${starLabelEn} (XP)`,
                amount: 0,
                balanceAfter: Math.round(nextCash),
              },
              ...nextTransactions,
            ].slice(0, 120);
          }

          nextAirports = nextAirports.map((ap) => (ap.id === apId ? updatedDraft : ap));

          departedEvents.push({
            flight: flt,
            airportId: apId,
            onTime,
            earnedXp,
            newTier: nextTier,
            newCycles: nextCycles,
            completedTier,
            completedTierNum,
            upgradedToStar,
            newLevel: lvlInfo.level,
          });

          // Surprise mid-shift Unique Arrival when airport reputation is high
          const alreadyHasActiveUnique = queue.some(
            (q) => q.isUniqueArrival && q.handlingStatus !== 'done'
          );
          if (
            onTime &&
            nextRep >= 72 &&
            !alreadyHasActiveUnique &&
            !spawnedMidShiftUnique &&
            queue.length < 11
          ) {
            const surpriseRng = seededRand(
              state.seed + nextShiftFlightsCount * 17 + Math.floor(now / 1000),
              state.currentShift
            );
            if (surpriseRng() < (nextRep >= 85 ? 0.45 : 0.28)) {
              spawnedMidShiftUnique = createUniqueArrivalCard(
                state.currentShift,
                updatedDraft,
                surpriseRng
              );
              uniqueArrivals.push(spawnedMidShiftUnique);
            }
          }
        }

        const tx: TransactionRecord = {
          id: uid('tx'),
          shift: state.currentShift,
          category: 'Flight Payout',
          descriptionBn: `${flt.flightCode} টেক অফ (${flt.aircraftCode}) → +$${flt.grossPayout.toLocaleString()}`,
          descriptionEn: `${flt.flightCode} Takeoff (${flt.aircraftCode}) → +$${flt.grossPayout.toLocaleString()}`,
          amount: Math.round(flt.grossPayout),
          balanceAfter: Math.round(nextCash),
        };
        nextTransactions = [tx, ...nextTransactions].slice(0, 120);

        return {
          ...flt,
          handlingStatus: 'done' as const,
          assignedRunwayIndex: undefined,
          runwayStartedAt: undefined,
          runwayEndsAt: undefined,
        };
      }

      return flt;
    });

    if (queueChanged) {
      const pruned = updatedQueue.filter((flt) => flt.handlingStatus !== 'done');
      nextQueuesByAirport[apId] = spawnedMidShiftUnique
        ? [...pruned, spawnedMidShiftUnique]
        : pruned;
    }
  }

  // Refresh 3 free crew automatically after 24 hours
  if (
    !nextDailyFreeCrewFlightId &&
    nextDailyFreeCrewResetAt > 0 &&
    now >= nextDailyFreeCrewResetAt
  ) {
    changed = true;
    nextDailyFreeCrewCount = DAILY_FREE_CREW_AMOUNT;
    nextDailyFreeCrewResetAt = 0;
  }

  // Automatically begin ground handling on newly landed flights when gate, crew, and cash allow
  for (const { apId, flightId } of newlyLandedRefs) {
    const ap = nextAirports.find((a) => a.id === apId);
    const queue = nextQueuesByAirport[apId] ?? [];
    const flt = queue.find((f) => f.id === flightId);
    if (!ap || !flt) continue;

    const gates = getAirportGates(ap);
    const gate = flt.assignedGateId
      ? gates.find((g) => g.id === flt.assignedGateId) ?? null
      : null;
    const { freeCrew } = getAirportHandlingStats(ap, queue);
    const hasDailyFree =
      !nextDailyFreeCrewFlightId && nextDailyFreeCrewCount > 0;

    let usesDailyFreeCrew = false;
    let hasEnoughCrew = freeCrew >= flt.requiredCrew;
    if (!hasEnoughCrew && hasDailyFree && freeCrew + nextDailyFreeCrewCount >= flt.requiredCrew) {
      usesDailyFreeCrew = true;
      hasEnoughCrew = true;
    }

    if (gate && hasEnoughCrew && nextCash >= flt.serviceCost) {
      const effectiveMinutes = computeEffectiveHandlingMinutes(
        ap,
        flt.handlingMinutes,
        flt.requiredEquipment
      );
      const durationMs = Math.round(effectiveMinutes * MS_PER_GAME_MINUTE);
      nextCash = Math.round(nextCash - flt.serviceCost);
      if (usesDailyFreeCrew) {
        nextDailyFreeCrewCount = 0;
        nextDailyFreeCrewFlightId = flt.id;
        nextDailyFreeCrewResetAt = 0;
      }

      const startedFlight: IncomingFlightCard = {
        ...flt,
        handlingStatus: 'handling' as const,
        assignedGateId: gate.id,
        usesDailyFreeCrew,
        handlingStartedAt: now,
        handlingEndsAt: now + durationMs,
        scheduledDepartureAt:
          flt.scheduledDepartureAt ??
          now + Math.round(flt.handlingMinutes * MS_PER_GAME_MINUTE) + 75000,
      };

      nextQueuesByAirport[apId] = queue.map((item) =>
        item.id === flt.id ? startedFlight : item
      );

      const tx: TransactionRecord = {
        id: uid('tx'),
        shift: state.currentShift,
        category: 'Ground Dispatch',
        descriptionBn: `${flt.flightCode} · গেট ${gate.number} (Cat ${gate.category})`,
        descriptionEn: `${flt.flightCode} · Gate ${gate.number} (Cat ${gate.category})`,
        amount: -Math.round(flt.serviceCost),
        balanceAfter: nextCash,
      };
      nextTransactions = [tx, ...nextTransactions].slice(0, 120);
      autoStartedFlights.push(startedFlight);
    } else {
      landedFlights.push(flt);
    }
  }

  // Continuous random radar arrivals across ALL unlocked airports (works across every tab!)
  for (const ap of nextAirports) {
    const queue = (nextQueuesByAirport[ap.id] ?? []).filter(
      (f) => f.handlingStatus !== 'done'
    );
    const waitingCount = queue.filter(
      (f) => f.handlingStatus === 'waiting_landing'
    ).length;
    const gatesCount = getAirportGatesCount(ap);
    const maxWaiting = Math.min(5, Math.max(3, gatesCount + 1 + Math.floor(ap.starTier / 2)));
    const maxTotal = Math.min(9, Math.max(5, gatesCount + 3 + ap.starTier));
    const isCompletelyIdle = queue.length === 0;

    if (waitingCount >= maxWaiting || queue.length >= maxTotal) {
      // Radar full: push next check slightly forward so there is a natural pause when a slot opens
      if (!nextArrivalAtByAirport[ap.id] || nextArrivalAtByAirport[ap.id] <= now) {
        nextArrivalAtByAirport[ap.id] =
          now + computeNextRandomArrivalDelayMs(ap, false);
        changed = true;
      }
      continue;
    }

    const scheduledAt = nextArrivalAtByAirport[ap.id];
    if (typeof scheduledAt !== 'number') {
      nextArrivalAtByAirport[ap.id] =
        now + computeNextRandomArrivalDelayMs(ap, isCompletelyIdle);
      changed = true;
      continue;
    }

    if (now >= scheduledAt) {
      const spawned = createSingleRandomIncomingFlight(
        state.currentShift,
        ap,
        state.aircraft,
        queue
      );
      nextQueuesByAirport[ap.id] = [...queue, spawned];
      nextArrivalAtByAirport[ap.id] =
        now + computeNextRandomArrivalDelayMs(ap, false);
      arrivedFlights.push({ airportId: ap.id, flight: spawned });
      changed = true;
    }
  }

  // Seamless automatic shift rollover every AUTO_SHIFT_FLIGHTS_THRESHOLD flights
  let nextShift = state.currentShift;
  let nextAircraft = state.aircraft;
  let nextShiftHistory = state.shiftHistory;
  let nextEmpireCompleted = state.empireCompleted;

  if (nextShiftFlightsCount >= AUTO_SHIFT_FLIGHTS_THRESHOLD) {
    changed = true;
    const fleetIncome = nextAircraft.reduce(
      (sum, p) => sum + computeAircraftShiftIncome({ ...state, airports: nextAirports }, p),
      0
    );
    const facilityIncome = nextAirports.reduce(
      (sum, a) => sum + computeAirportShiftPassiveIncome(a),
      0
    );
    const airportUpkeep = nextAirports.reduce(
      (sum, a) => sum + computeAirportShiftUpkeep(a),
      0
    );
    const fleetUpkeep = nextAircraft.reduce(
      (sum, p) => sum + computeAircraftShiftUpkeep(p),
      0
    );
    const totalUpkeep = airportUpkeep + fleetUpkeep;
    const passiveNet = fleetIncome + facilityIncome - totalUpkeep;
    nextCash = Math.max(0, Math.round(nextCash + passiveNet));

    nextAircraft = nextAircraft.map((p) => {
      const m = getAircraftModel(p.modelId);
      return {
        ...p,
        totalFlightsCompleted: p.totalFlightsCompleted + m.flightsPerShift,
      };
    });

    const extraFleetFlights = nextAircraft.reduce(
      (sum, p) => sum + getAircraftModel(p.modelId).flightsPerShift,
      0
    );
    nextAirports = nextAirports.map((ap) => {
      const apIncome = computeAirportShiftPassiveIncome(ap);
      const assignedFlights = nextAircraft
        .filter((p) => p.assignedAirportId === ap.id)
        .reduce((s, p) => s + getAircraftModel(p.modelId).flightsPerShift, 0);
      return {
        ...ap,
        rentedCrew: 0,
        rentedEquipment: [],
        flightsHandledTotal: ap.flightsHandledTotal + assignedFlights,
        totalEarned: ap.totalEarned + apIncome,
      };
    });

    const totalFlightsThisShift = nextShiftFlightsCount + extraFleetFlights;
    const totalRevenueThisShift = nextShiftHandlingProfit + fleetIncome + facilityIncome;
    const netShiftProfit = nextShiftHandlingProfit + passiveNet;

    const allTenUnlockedAndThreeStar =
      nextAirports.length >= WORLD_AIRPORTS.length &&
      nextAirports.every((a) => a.starTier === 3);
    const justCompletedEmpire = !nextEmpireCompleted && allTenUnlockedAndThreeStar;

    const historyEntry = {
      shift: nextShift,
      label: `S${nextShift}`,
      cash: nextCash,
      totalRevenue: totalRevenueThisShift,
      totalUpkeep,
      netProfit: netShiftProfit,
      flightsHandled: totalFlightsThisShift,
      airportsOwned: nextAirports.length,
      fleetCount: nextAircraft.length,
    };

    nextTransactions = [
      {
        id: uid('tx'),
        shift: nextShift,
        category: 'Shift Settlement',
        descriptionBn: `শিফট ${nextShift} স্বয়ংক্রিয় নিষ্পত্তি`,
        descriptionEn: `Shift ${nextShift} auto-settlement`,
        amount: Math.round(passiveNet),
        balanceAfter: nextCash,
      },
      ...nextTransactions,
    ].slice(0, 120);

    autoShiftRollovers.push({
      shift: nextShift,
      netProfit: netShiftProfit,
      justCompletedEmpire,
    });

    nextShiftHistory = [...nextShiftHistory, historyEntry].slice(-48);
    nextEmpireCompleted = nextEmpireCompleted || justCompletedEmpire;
    nextShift += 1;
    nextHandledIds = [];
    nextShiftHandlingProfit = 0;
    nextShiftFlightsCount = 0;
    nextShiftPassengersCount = 0;
  }

  if (!changed) return null;

  return {
    state: {
      ...state,
      currentShift: nextShift,
      cash: nextCash,
      airports: nextAirports,
      aircraft: nextAircraft,
      handledFlightIdsThisShift: nextHandledIds,
      shiftHandlingProfit: nextShiftHandlingProfit,
      shiftFlightsCount: nextShiftFlightsCount,
      shiftPassengersCount: nextShiftPassengersCount,
      shiftHistory: nextShiftHistory,
      empireCompleted: nextEmpireCompleted,
      transactions: nextTransactions,
      dailyFreeCrewCount: nextDailyFreeCrewCount,
      dailyFreeCrewFlightId: nextDailyFreeCrewFlightId,
      dailyFreeCrewResetAt: nextDailyFreeCrewResetAt,
      queuesByAirport: nextQueuesByAirport,
      nextArrivalAtByAirport,
      incomingFlights: nextQueuesByAirport[state.activeAirportId] ?? state.incomingFlights,
    },
    completedFlights,
    landedFlights,
    autoStartedFlights,
    departedFlights,
    departedEvents,
    uniqueArrivals,
    arrivedFlights,
    autoShiftRollovers,
  };
}

export function takeoffFlight(
  state: GameState,
  flightId: string,
  now = Date.now()
): EngineResult {
  const activeAp =
    state.airports.find((a) => a.id === state.activeAirportId) ?? state.airports[0];
  const queue = state.queuesByAirport[activeAp.id] ?? state.incomingFlights;
  const flight = queue.find((f) => f.id === flightId);

  if (!flight) {
    return { state, ok: false, messageBn: 'ফ্লাইট পাওয়া যায়নি।', messageEn: 'Flight not found.' };
  }
  if (flight.handlingStatus !== 'waiting_takeoff') {
    return {
      state,
      ok: false,
      messageBn: 'বিমানটি এখনো টেক অফের জন্য প্রস্তুত নয়।',
      messageEn: 'Flight is not ready for takeoff yet.',
    };
  }

  const runwayIdx = findFreeRunwayIndex(activeAp.id, queue);
  if (runwayIdx === null) {
    return {
      state,
      ok: false,
      messageBn: 'রানওয়ে এখন ব্যস্ত — বিমানটি পার হওয়া পর্যন্ত অপেক্ষা করুন।',
      messageEn: 'Runway occupied — wait until the current aircraft clears the runway.',
    };
  }

  const departedOnTime =
    typeof flight.scheduledDepartureAt === 'number'
      ? now <= flight.scheduledDepartureAt
      : true;

  const nextQueue = queue.map((f) =>
    f.id === flightId
      ? {
          ...f,
          handlingStatus: 'runway_takeoff' as const,
          assignedRunwayIndex: runwayIdx,
          runwayStartedAt: now,
          runwayEndsAt: now + RUNWAY_TRAVERSAL_MS,
          departedOnTime,
        }
      : f
  );

  return {
    state: {
      ...state,
      incomingFlights: nextQueue,
      queuesByAirport: {
        ...state.queuesByAirport,
        [activeAp.id]: nextQueue,
      },
    },
    ok: true,
    messageBn: `${flight.aircraftCode} রানওয়ে-${runwayIdx + 1} দিয়ে টেক অফ করছে...`,
    messageEn: `${flight.aircraftCode} taking off on Runway-${runwayIdx + 1}...`,
  };
}

export function hirePermanentCrew(state: GameState, airportId: string): EngineResult {
  const ap = state.airports.find((a) => a.id === airportId);
  if (!ap) return { state, ok: false, messageBn: 'পাওয়া যায়নি।', messageEn: 'Not found.' };
  if (ap.permanentCrew >= MAX_PERMANENT_CREW) {
    return {
      state,
      ok: false,
      messageBn: 'স্থায়ী ক্রু সর্বোচ্চ সীমায় পৌঁছেছে।',
      messageEn: 'Permanent crew at maximum.',
    };
  }
  const cost = computeCrewHireCost(ap);
  if (state.cash < cost) {
    return {
      state,
      ok: false,
      messageBn: `স্থায়ী ক্রু নিয়োগে $${cost.toLocaleString()} প্রয়োজন।`,
      messageEn: `Need $${cost.toLocaleString()} to hire permanent crew.`,
    };
  }
  const def = getWorldAirportDef(airportId);
  const nextCash = Math.round(state.cash - cost);
  return {
    state: {
      ...state,
      cash: nextCash,
      airports: state.airports.map((a) =>
        a.id === airportId ? { ...a, permanentCrew: a.permanentCrew + 1 } : a
      ),
      transactions: addTransaction(
        state,
        'Crew Hire',
        `${def.iata}: +১ স্থায়ী ক্রু নিয়োগ`,
        `${def.iata}: Hired +1 permanent crew`,
        -cost,
        nextCash
      ),
    },
    ok: true,
    messageBn: `${def.iata}-এ ১ জন স্থায়ী ক্রু যুক্ত হয়েছে!`,
    messageEn: `Hired +1 permanent crew at ${def.iata}!`,
  };
}


export function buyGroundEquipment(
  state: GameState,
  airportId: string,
  eqId: GroundEquipmentId
): EngineResult {
  const ap = state.airports.find((a) => a.id === airportId);
  if (!ap) return { state, ok: false, messageBn: 'পাওয়া যায়নি।', messageEn: 'Not found.' };
  const currentCount = getEquipmentOwnedCount(ap, eqId);
  if (currentCount >= MAX_EQUIPMENT_PER_AIRPORT) {
    return {
      state,
      ok: false,
      messageBn: `সর্বোচ্চ ${MAX_EQUIPMENT_PER_AIRPORT}টি কেনা সম্পন্ন হয়েছে।`,
      messageEn: `Max ${MAX_EQUIPMENT_PER_AIRPORT} already owned.`,
    };
  }
  const eqDef = getGroundEquipmentDef(eqId);
  if (state.cash < eqDef.buyCost) {
    return {
      state,
      ok: false,
      messageBn: `${eqDef.nameBn} কিনতে $${eqDef.buyCost.toLocaleString()} প্রয়োজন।`,
      messageEn: `Need $${eqDef.buyCost.toLocaleString()} to buy ${eqDef.nameEn}.`,
    };
  }
  const def = getWorldAirportDef(airportId);
  const nextCash = Math.round(state.cash - eqDef.buyCost);
  const nextCount = currentCount + 1;
  return {
    state: {
      ...state,
      cash: nextCash,
      airports: state.airports.map((a) =>
        a.id === airportId
          ? {
              ...a,
              ownedEquipment: a.ownedEquipment.includes(eqId)
                ? a.ownedEquipment
                : [...a.ownedEquipment, eqId],
              rentedEquipment: a.rentedEquipment.filter((id) => id !== eqId),
              equipmentCounts: {
                ...(a.equipmentCounts ?? {}),
                [eqId]: nextCount,
              },
            }
          : a
      ),
      transactions: addTransaction(
        state,
        'Equipment Buy',
        `${def.iata}: ${eqDef.nameBn} ক্রয় (${nextCount}/${MAX_EQUIPMENT_PER_AIRPORT})`,
        `${def.iata}: Purchased ${eqDef.nameEn} (${nextCount}/${MAX_EQUIPMENT_PER_AIRPORT})`,
        -eqDef.buyCost,
        nextCash
      ),
    },
    ok: true,
    messageBn: `${eqDef.nameBn} (${nextCount}/${MAX_EQUIPMENT_PER_AIRPORT}) কেনা হয়েছে!`,
    messageEn: `Purchased ${eqDef.nameEn} (${nextCount}/${MAX_EQUIPMENT_PER_AIRPORT})!`,
  };
}

export function rentGroundEquipment(
  state: GameState,
  airportId: string,
  eqId: GroundEquipmentId
): EngineResult {
  const ap = state.airports.find((a) => a.id === airportId);
  if (!ap) return { state, ok: false, messageBn: 'পাওয়া যায়নি।', messageEn: 'Not found.' };
  if (ap.ownedEquipment.includes(eqId) || ap.rentedEquipment.includes(eqId)) {
    return { state, ok: false, messageBn: 'ইতিমধ্যে সক্রিয় আছে।', messageEn: 'Already available.' };
  }
  const eqDef = getGroundEquipmentDef(eqId);
  if (state.cash < eqDef.rentCost) {
    return {
      state,
      ok: false,
      messageBn: `${eqDef.nameBn} ভাড়ায় $${eqDef.rentCost.toLocaleString()} প্রয়োজন।`,
      messageEn: `Need $${eqDef.rentCost.toLocaleString()} to rent ${eqDef.nameEn}.`,
    };
  }
  const def = getWorldAirportDef(airportId);
  const nextCash = Math.round(state.cash - eqDef.rentCost);
  return {
    state: {
      ...state,
      cash: nextCash,
      airports: state.airports.map((a) =>
        a.id === airportId
          ? { ...a, rentedEquipment: [...a.rentedEquipment, eqId] }
          : a
      ),
      transactions: addTransaction(
        state,
        'Equipment Rent',
        `${def.iata}: ${eqDef.nameBn} ভাড়া (১ শিফট)`,
        `${def.iata}: Rented ${eqDef.nameEn} (1 shift)`,
        -eqDef.rentCost,
        nextCash
      ),
    },
    ok: true,
    messageBn: `এই শিফটের জন্য ${eqDef.nameBn} ভাড়া নেওয়া হয়েছে।`,
    messageEn: `Rented ${eqDef.nameEn} for this shift.`,
  };
}

export function advanceShift(state: GameState): EngineResult {
  const hasHandlingInProgress = Object.values(state.queuesByAirport).some((q) =>
    q.some(
      (f) =>
        f.handlingStatus === 'handling' ||
        f.handlingStatus === 'runway_landing' ||
        f.handlingStatus === 'runway_takeoff'
    )
  );
  if (hasHandlingInProgress) {
    return {
      state,
      ok: false,
      messageBn: 'বিমান রানওয়ে বা হ্যান্ডলিংয়ে আছে — সম্পন্ন হওয়া পর্যন্ত অপেক্ষা করুন।',
      messageEn: 'Aircraft is still on runway or in handling — wait until complete.',
    };
  }

  const fleetIncome = state.aircraft.reduce(
    (sum, p) => sum + computeAircraftShiftIncome(state, p),
    0
  );
  const facilityIncome = state.airports.reduce(
    (sum, a) => sum + computeAirportShiftPassiveIncome(a),
    0
  );
  const airportUpkeep = state.airports.reduce(
    (sum, a) => sum + computeAirportShiftUpkeep(a),
    0
  );
  const fleetUpkeep = state.aircraft.reduce(
    (sum, p) => sum + computeAircraftShiftUpkeep(p),
    0
  );
  const totalUpkeep = airportUpkeep + fleetUpkeep;
  const passiveNet = fleetIncome + facilityIncome - totalUpkeep;
  const nextCash = Math.max(0, Math.round(state.cash + passiveNet));

  const updatedAircraft = state.aircraft.map((p) => {
    const m = getAircraftModel(p.modelId);
    return {
      ...p,
      totalFlightsCompleted: p.totalFlightsCompleted + m.flightsPerShift,
    };
  });

  const extraFleetFlights = updatedAircraft.reduce(
    (sum, p) => sum + getAircraftModel(p.modelId).flightsPerShift,
    0
  );
  const extraPassengers = updatedAircraft.reduce((sum, p) => {
    const m = getAircraftModel(p.modelId);
    return sum + m.flightsPerShift * m.passengersPerFlight;
  }, 0);

  // Reset shift-only crew & equipment rentals on shift rollover
  const updatedAirports: OwnedAirport[] = state.airports.map((ap) => {
    const apIncome = computeAirportShiftPassiveIncome(ap);
    const assignedFlights = updatedAircraft
      .filter((p) => p.assignedAirportId === ap.id)
      .reduce((s, p) => s + getAircraftModel(p.modelId).flightsPerShift, 0);
    return {
      ...ap,
      rentedCrew: 0,
      rentedEquipment: [],
      flightsHandledTotal: ap.flightsHandledTotal + assignedFlights,
      totalEarned: ap.totalEarned + apIncome,
    };
  });

  const nextShift = state.currentShift + 1;
  const nextQueuesByAirport: Record<string, IncomingFlightCard[]> = {};
  for (const ap of updatedAirports) {
    nextQueuesByAirport[ap.id] = generateIncomingFlightsForAirport(
      nextShift,
      state.seed,
      ap,
      updatedAircraft
    );
  }
  const activeAp =
    updatedAirports.find((a) => a.id === state.activeAirportId) ?? updatedAirports[0];
  const nextFlights = nextQueuesByAirport[activeAp.id] ?? [];

  const totalFlightsThisShift = state.shiftFlightsCount + extraFleetFlights;
  const totalPassengersThisShift = state.shiftPassengersCount + extraPassengers;
  const totalRevenueThisShift = state.shiftHandlingProfit + fleetIncome + facilityIncome;
  const netShiftProfit = state.shiftHandlingProfit + passiveNet;

  const allTenUnlockedAndThreeStar =
    updatedAirports.length >= WORLD_AIRPORTS.length &&
    updatedAirports.every((a) => a.starTier === 3);
  const justCompletedEmpire = !state.empireCompleted && allTenUnlockedAndThreeStar;

  const historyEntry = {
    shift: state.currentShift,
    label: `S${state.currentShift}`,
    cash: nextCash,
    totalRevenue: totalRevenueThisShift,
    totalUpkeep,
    netProfit: netShiftProfit,
    flightsHandled: totalFlightsThisShift,
    airportsOwned: updatedAirports.length,
    fleetCount: updatedAircraft.length,
  };

  const nextState: GameState = {
    ...state,
    currentShift: nextShift,
    cash: nextCash,
    airports: updatedAirports,
    aircraft: updatedAircraft,
    incomingFlights: nextFlights,
    queuesByAirport: nextQueuesByAirport,
    handledFlightIdsThisShift: [],
    shiftHandlingProfit: 0,
    shiftFlightsCount: 0,
    shiftPassengersCount: 0,
    empireCompleted: state.empireCompleted || justCompletedEmpire,
    shiftHistory: [...state.shiftHistory, historyEntry].slice(-48),
    transactions: addTransaction(
      state,
      'Shift Settlement',
      `শিফট ${state.currentShift} নিষ্পত্তি`,
      `Shift ${state.currentShift} settlement`,
      passiveNet,
      nextCash
    ),
  };

  const shiftSummary: ShiftSummary = {
    shift: state.currentShift,
    flightsHandledThisShift: totalFlightsThisShift,
    passengersServed: totalPassengersThisShift,
    handlingIncome: state.shiftHandlingProfit,
    fleetRouteIncome: fleetIncome,
    facilityIncome,
    upkeepPaid: totalUpkeep,
    netShiftProfit,
    endingCash: nextCash,
    justCompletedEmpire,
  };

  return {
    state: nextState,
    ok: true,
    messageBn: `শিফট ${nextShift} শুরু!`,
    messageEn: `Shift ${nextShift} started!`,
    shiftSummary,
  };
}

export function switchActiveAirport(state: GameState, airportId: string): EngineResult {
  const target = state.airports.find((a) => a.id === airportId);
  if (!target) {
    return { state, ok: false, messageBn: 'এয়ারপোর্ট পাওয়া যায়নি।', messageEn: 'Airport not owned.' };
  }
  if (state.activeAirportId === airportId) {
    return { state, ok: true, messageBn: '', messageEn: '' };
  }
  const def = getWorldAirportDef(airportId);
  const existingQueue =
    state.queuesByAirport[airportId] ??
    generateIncomingFlightsForAirport(state.currentShift, state.seed, target, state.aircraft);

  return {
    state: {
      ...state,
      activeAirportId: airportId,
      incomingFlights: existingQueue,
      queuesByAirport: {
        ...state.queuesByAirport,
        [airportId]: existingQueue,
      },
    },
    ok: true,
    messageBn: `${def.nameBn} (${def.iata})`,
    messageEn: `${def.nameEn} (${def.iata})`,
  };
}

export function upgradeAirportStar(state: GameState, airportId: string): EngineResult {
  const ap = state.airports.find((a) => a.id === airportId);
  if (!ap) return { state, ok: false, messageBn: 'পাওয়া যায়নি।', messageEn: 'Not found.' };
  if (ap.starTier >= 3) {
    return {
      state,
      ok: false,
      messageBn: 'ইতিমধ্যে ৩-স্টার আন্তর্জাতিক মানের!',
      messageEn: 'Already at 3-Star International!',
    };
  }

  const def = getWorldAirportDef(airportId);
  const nextTier: AirportStarTier = ap.starTier === 1 ? 2 : 3;
  const cost = nextTier === 2 ? def.tier2UpgradeCost : def.tier3UpgradeCost;

  if (state.cash < cost) {
    return {
      state,
      ok: false,
      messageBn: `${nextTier} স্টারে উন্নীত করতে $${cost.toLocaleString()} প্রয়োজন।`,
      messageEn: `Need $${cost.toLocaleString()} to upgrade to ${nextTier}-Star.`,
    };
  }

  const nextCash = Math.round(state.cash - cost);
  const minXpForStar = getTotalXpForLevelStart(
    nextTier === 2 ? STAR_2_LEVEL : STAR_3_LEVEL
  );
  const updatedAirports = state.airports.map((a) =>
    a.id === airportId
      ? { ...a, starTier: nextTier, xp: Math.max(a.xp ?? 0, minXpForStar) }
      : a
  );
  const updatedTarget = updatedAirports.find((a) => a.id === airportId) ?? updatedAirports[0];
  const updatedQueue = generateIncomingFlightsForAirport(
    state.currentShift,
    state.seed,
    updatedTarget,
    state.aircraft
  );

  const tierLabelBn = nextTier === 2 ? '২-স্টার রিজিয়নাল' : '৩-স্টার আন্তর্জাতিক';
  const tierLabelEn = nextTier === 2 ? '2-Star Regional' : '3-Star International';

  return {
    state: {
      ...state,
      cash: nextCash,
      airports: updatedAirports,
      queuesByAirport: {
        ...state.queuesByAirport,
        [airportId]: updatedQueue,
      },
      incomingFlights:
        state.activeAirportId === airportId ? updatedQueue : state.incomingFlights,
      transactions: addTransaction(
        state,
        'Star Upgrade',
        `${def.nameBn} → ${tierLabelBn}`,
        `${def.nameEn} → ${tierLabelEn}`,
        -cost,
        nextCash
      ),
    },
    ok: true,
    messageBn: `${def.nameBn} এখন ${tierLabelBn}!`,
    messageEn: `${def.nameEn} upgraded to ${tierLabelEn}!`,
  };
}

export function expandAirportGates(
  state: GameState,
  airportId: string,
  targetGateNumber?: number
): EngineResult {
  const ap = state.airports.find((a) => a.id === airportId);
  if (!ap) return { state, ok: false, messageBn: 'পাওয়া যায়নি।', messageEn: 'Not found.' };
  const def = getWorldAirportDef(airportId);
  const currentGates = getAirportGates(ap);
  if (currentGates.length >= def.maxGates) {
    return {
      state,
      ok: false,
      messageBn: `${def.iata}-এর সব ${def.maxGates}টি গেট আনলক হয়েছে!`,
      messageEn: `All ${def.maxGates} gates at ${def.iata} unlocked!`,
    };
  }

  const ownedNumbers = new Set(currentGates.map((g) => g.number));
  let nextNum = 0;
  if (
    typeof targetGateNumber === 'number' &&
    targetGateNumber >= 1 &&
    targetGateNumber <= def.maxGates &&
    !ownedNumbers.has(targetGateNumber)
  ) {
    nextNum = targetGateNumber;
  } else {
    for (let n = 1; n <= def.maxGates; n++) {
      if (!ownedNumbers.has(n)) {
        nextNum = n;
        break;
      }
    }
  }
  if (nextNum <= 0) {
    return {
      state,
      ok: false,
      messageBn: `${def.iata}-এর সব ${def.maxGates}টি গেট আনলক হয়েছে!`,
      messageEn: `All ${def.maxGates} gates at ${def.iata} unlocked!`,
    };
  }

  const cost =
    typeof targetGateNumber === 'number'
      ? computeGateUnlockCostForNumber(ap, nextNum)
      : computeGateExpandCost(ap);
  if (state.cash < cost) {
    return {
      state,
      ok: false,
      messageBn: `গেট আনলক করতে $${cost.toLocaleString()} প্রয়োজন।`,
      messageEn: `Need $${cost.toLocaleString()} to unlock next gate.`,
    };
  }
  const nextCash = Math.round(state.cash - cost);
  const nextGate = {
    id: `G${nextNum}`,
    number: nextNum,
    category: 'A' as const,
  };
  const updatedGates = [...currentGates, nextGate].sort((a, b) => a.number - b.number);

  return {
    state: {
      ...state,
      cash: nextCash,
      airports: state.airports.map((a) =>
        a.id === airportId
          ? {
              ...a,
              gates: updatedGates,
              gatesLevel: updatedGates.length,
              permanentCrew: a.permanentCrew + 3,
            }
          : a
      ),
      transactions: addTransaction(
        state,
        'Gate Unlock',
        `${def.iata}: স্ট্যান্ড G${nextNum} ক্রয় (+৩ স্থায়ী ক্রু)`,
        `${def.iata}: Unlocked Stand G${nextNum} (+3 permanent crew)`,
        -cost,
        nextCash
      ),
    },
    ok: true,
    messageBn: `${def.iata}-এ স্ট্যান্ড G${nextNum} কেনা হয়েছে (+৩ স্থায়ী ক্রু)!`,
    messageEn: `Unlocked Stand G${nextNum} at ${def.iata} (+3 permanent crew)!`,
  };
}

export function upgradeGateCategory(
  state: GameState,
  airportId: string,
  gateId: string
): EngineResult {
  const ap = state.airports.find((a) => a.id === airportId);
  if (!ap) return { state, ok: false, messageBn: 'পাওয়া যায়নি।', messageEn: 'Not found.' };
  const gates = getAirportGates(ap);
  const gate = gates.find((g) => g.id === gateId);
  if (!gate) return { state, ok: false, messageBn: 'গেট পাওয়া যায়নি।', messageEn: 'Gate not found.' };

  const nextCat = getNextGateCategory(gate.category);
  const cost = computeGateCategoryUpgradeCost(ap, gate.category);
  if (!nextCat || cost === null) {
    return {
      state,
      ok: false,
      messageBn: `গেট G${gate.number} ইতিমধ্যে সর্বোচ্চ ক্যাটাগরি G-তে আছে।`,
      messageEn: `Gate G${gate.number} is already at max Category G.`,
    };
  }
  if (state.cash < cost) {
    return {
      state,
      ok: false,
      messageBn: `গেট G${gate.number} Cat ${nextCat}-তে আপগ্রেড করতে $${cost.toLocaleString()} প্রয়োজন।`,
      messageEn: `Need $${cost.toLocaleString()} to upgrade Gate G${gate.number} to Cat ${nextCat}.`,
    };
  }

  const def = getWorldAirportDef(airportId);
  const nextCash = Math.round(state.cash - cost);
  const updatedGates = gates.map((g) =>
    g.id === gateId ? { ...g, category: nextCat } : g
  );
  const updatedAirports = state.airports.map((a) =>
    a.id === airportId ? { ...a, gates: updatedGates } : a
  );

  return {
    state: {
      ...state,
      cash: nextCash,
      airports: updatedAirports,
      transactions: addTransaction(
        state,
        'Gate Upgrade',
        `${def.iata}: গেট G${gate.number} → Cat ${nextCat}`,
        `${def.iata}: Gate G${gate.number} → Cat ${nextCat}`,
        -cost,
        nextCash
      ),
    },
    ok: true,
    messageBn: `গেট G${gate.number} এখন ক্যাটাগরি ${nextCat}!`,
    messageEn: `Gate G${gate.number} upgraded to Category ${nextCat}!`,
  };
}

export function buyWorldAirport(state: GameState, airportId: string): EngineResult {
  if (state.airports.some((a) => a.id === airportId)) {
    return { state, ok: false, messageBn: 'ইতিমধ্যে কেনা আছে।', messageEn: 'Already owned.' };
  }
  const def = getWorldAirportDef(airportId);
  if (state.cash < def.unlockPrice) {
    return {
      state,
      ok: false,
      messageBn: `${def.nameBn} কিনতে $${def.unlockPrice.toLocaleString()} প্রয়োজন।`,
      messageEn: `Need $${def.unlockPrice.toLocaleString()} to buy ${def.nameEn}.`,
    };
  }

  const nextCash = Math.round(state.cash - def.unlockPrice);
  const newAp: OwnedAirport = {
    id: def.id,
    iata: def.iata,
    starTier: 1,
    gatesLevel: 1,
    gates: [{ id: 'G1', number: 1, category: 'A' }],
    permanentCrew: 3,
    rentedCrew: 0,
    ownedEquipment: ['gpu', 'fuel_truck', 'baggage_loader', 'pushback_tug'],
    rentedEquipment: [],
    equipmentCounts: {
      gpu: 1,
      fuel_truck: 1,
      baggage_loader: 1,
      pushback_tug: 1,
    },
    facilitiesInstalled: [],
    flightsHandledTotal: 0,
    totalEarned: 0,
    unlockedAtShift: state.currentShift,
    xp: 0,
    reputation: 68,
    contractProgress: {},
  };

  const nextFlights = generateIncomingFlightsForAirport(
    state.currentShift,
    state.seed,
    newAp,
    state.aircraft
  );

  return {
    state: {
      ...state,
      cash: nextCash,
      activeAirportId: newAp.id,
      airports: [...state.airports, newAp],
      incomingFlights: nextFlights,
      queuesByAirport: {
        ...state.queuesByAirport,
        [newAp.id]: nextFlights,
      },
      nextArrivalAtByAirport: {
        ...(state.nextArrivalAtByAirport ?? {}),
        [newAp.id]: Date.now() + 9000,
      },
      transactions: addTransaction(
        state,
        'Buy Airport',
        `${def.nameBn} (${def.iata}) ক্রয়`,
        `Bought ${def.nameEn} (${def.iata})`,
        -def.unlockPrice,
        nextCash
      ),
    },
    ok: true,
    messageBn: `${def.nameBn} (${def.iata}) চালু হয়েছে!`,
    messageEn: `${def.nameEn} (${def.iata}) unlocked!`,
  };
}

export function buyAircraft(
  state: GameState,
  modelId: string,
  targetAirportId?: string
): EngineResult {
  const model = getAircraftModel(modelId);
  const eligibleAirports = state.airports.filter(
    (a) => a.starTier >= model.minAirportStar
  );
  if (eligibleAirports.length === 0) {
    return {
      state,
      ok: false,
      messageBn: `অন্তত ${model.minAirportStar}-স্টার এয়ারপোর্ট প্রয়োজন।`,
      messageEn: `Requires at least a ${model.minAirportStar}-Star airport first.`,
    };
  }

  const totalGates = state.airports.reduce((sum, a) => sum + getAirportGatesCount(a), 0);
  if (state.aircraft.length >= totalGates) {
    return {
      state,
      ok: false,
      messageBn: 'সব গেট পূর্ণ! গেট বাড়ান অথবা নতুন এয়ারপোর্ট কিনুন।',
      messageEn: 'All gates full! Expand gates or buy another airport.',
    };
  }

  if (state.cash < model.purchasePrice) {
    return {
      state,
      ok: false,
      messageBn: 'পর্যাপ্ত তহবিল নেই।',
      messageEn: 'Insufficient funds.',
    };
  }

  const chosenAirport =
    eligibleAirports.find((a) => a.id === targetAirportId) ??
    eligibleAirports.find((a) => a.id === state.activeAirportId) ??
    eligibleAirports[eligibleAirports.length - 1];

  const reg = `S2-${chosenAirport.iata}${10 + state.aircraft.length}`;
  const plane: OwnedAircraft = {
    id: uid('plane'),
    modelId: model.id,
    registration: reg,
    assignedAirportId: chosenAirport.id,
    purchasePrice: model.purchasePrice,
    currentValue: Math.round(model.purchasePrice * 0.78),
    upgradeLevel: 1,
    totalFlightsCompleted: 0,
  };

  const nextCash = Math.round(state.cash - model.purchasePrice);
  return {
    state: {
      ...state,
      cash: nextCash,
      aircraft: [...state.aircraft, plane],
      transactions: addTransaction(
        state,
        'Buy Aircraft',
        `${model.nameBn} (${chosenAirport.iata})`,
        `Bought ${model.nameEn} (${chosenAirport.iata})`,
        -model.purchasePrice,
        nextCash
      ),
    },
    ok: true,
    messageBn: `${model.nameBn} (${chosenAirport.iata}) যুক্ত হয়েছে!`,
    messageEn: `${model.nameEn} added to ${chosenAirport.iata}!`,
  };
}

export function reassignAircraft(
  state: GameState,
  planeId: string,
  airportId: string
): EngineResult {
  const plane = state.aircraft.find((p) => p.id === planeId);
  const ap = state.airports.find((a) => a.id === airportId);
  if (!plane || !ap) return { state, ok: false, messageBn: 'পাওয়া যায়নি।', messageEn: 'Not found.' };
  const model = getAircraftModel(plane.modelId);
  if (ap.starTier < model.minAirportStar) {
    return {
      state,
      ok: false,
      messageBn: `${ap.iata} এখনো ${model.minAirportStar}-স্টার হয়নি।`,
      messageEn: `${ap.iata} must be ${model.minAirportStar}-Star first.`,
    };
  }
  return {
    state: {
      ...state,
      aircraft: state.aircraft.map((p) =>
        p.id === planeId ? { ...p, assignedAirportId: airportId } : p
      ),
    },
    ok: true,
    messageBn: `${model.code} → ${ap.iata}`,
    messageEn: `${model.code} → ${ap.iata}`,
  };
}

export function upgradeAircraft(state: GameState, planeId: string): EngineResult {
  const plane = state.aircraft.find((p) => p.id === planeId);
  if (!plane) return { state, ok: false, messageBn: 'পাওয়া যায়নি।', messageEn: 'Not found.' };
  if (plane.upgradeLevel >= 3) {
    return { state, ok: false, messageBn: 'সর্বোচ্চ লেভেলে আছে।', messageEn: 'Already maxed.' };
  }
  const model = getAircraftModel(plane.modelId);
  const cost = Math.round(model.purchasePrice * 0.42 * plane.upgradeLevel);
  if (state.cash < cost) {
    return {
      state,
      ok: false,
      messageBn: `আপগ্রেডের জন্য $${cost.toLocaleString()} প্রয়োজন।`,
      messageEn: `Need $${cost.toLocaleString()} to upgrade.`,
    };
  }
  const nextCash = Math.round(state.cash - cost);
  return {
    state: {
      ...state,
      cash: nextCash,
      aircraft: state.aircraft.map((p) =>
        p.id === planeId
          ? {
              ...p,
              upgradeLevel: p.upgradeLevel + 1,
              currentValue: Math.round(p.currentValue + cost * 0.65),
            }
          : p
      ),
      transactions: addTransaction(
        state,
        'Aircraft Upgrade',
        `${model.code} আপগ্রেড (Lv ${plane.upgradeLevel + 1})`,
        `${model.code} upgrade (Lv ${plane.upgradeLevel + 1})`,
        -cost,
        nextCash
      ),
    },
    ok: true,
    messageBn: `${model.code} আপগ্রেড সম্পন্ন!`,
    messageEn: `${model.code} upgraded!`,
  };
}

export function sellAircraft(state: GameState, planeId: string): EngineResult {
  const plane = state.aircraft.find((p) => p.id === planeId);
  if (!plane) return { state, ok: false, messageBn: 'পাওয়া যায়নি।', messageEn: 'Not found.' };
  const model = getAircraftModel(plane.modelId);
  const nextCash = Math.round(state.cash + plane.currentValue);
  return {
    state: {
      ...state,
      cash: nextCash,
      aircraft: state.aircraft.filter((p) => p.id !== planeId),
      transactions: addTransaction(
        state,
        'Aircraft Sale',
        `${model.code} বিক্রি`,
        `Sold ${model.code}`,
        plane.currentValue,
        nextCash
      ),
    },
    ok: true,
    messageBn: `${model.code} বিক্রি (+$${plane.currentValue.toLocaleString()})।`,
    messageEn: `Sold ${model.code} (+$${plane.currentValue.toLocaleString()}).`,
  };
}

export function buildAirportFacility(
  state: GameState,
  airportId: string,
  facilityId: string
): EngineResult {
  const ap = state.airports.find((a) => a.id === airportId);
  if (!ap) return { state, ok: false, messageBn: 'পাওয়া যায়নি।', messageEn: 'Not found.' };
  if (ap.facilitiesInstalled.includes(facilityId)) {
    return { state, ok: false, messageBn: 'ইতিমধ্যে নির্মিত।', messageEn: 'Already built.' };
  }
  const fac = getFacilityDef(facilityId);
  if (ap.starTier < fac.minAirportStar) {
    return {
      state,
      ok: false,
      messageBn: `অন্তত ${fac.minAirportStar}-স্টার প্রয়োজন।`,
      messageEn: `Requires ${fac.minAirportStar}-Star airport.`,
    };
  }
  if (state.cash < fac.buildCost) {
    return {
      state,
      ok: false,
      messageBn: 'পর্যাপ্ত তহবিল নেই।',
      messageEn: 'Insufficient funds.',
    };
  }

  const nextCash = Math.round(state.cash - fac.buildCost);
  const def = getWorldAirportDef(airportId);
  return {
    state: {
      ...state,
      cash: nextCash,
      airports: state.airports.map((a) =>
        a.id === airportId
          ? { ...a, facilitiesInstalled: [...a.facilitiesInstalled, facilityId] }
          : a
      ),
      transactions: addTransaction(
        state,
        'Facility',
        `${def.iata}: ${fac.nameBn}`,
        `${def.iata}: ${fac.nameEn}`,
        -fac.buildCost,
        nextCash
      ),
    },
    ok: true,
    messageBn: `${fac.nameBn} (${def.iata}) চালু!`,
    messageEn: `${fac.nameEn} built at ${def.iata}!`,
  };
}

export function continueSandbox(state: GameState): GameState {
  return { ...state, continueSandbox: true };
}

export function getNextAffordableAirport(state: GameState) {
  const owned = new Set(state.airports.map((a) => a.id));
  const next = WORLD_AIRPORTS.find((a) => !owned.has(a.id));
  if (!next) return null;
  return {
    def: next,
    canAfford: state.cash >= next.unlockPrice,
  };
}

export function getEconomicsSummary(state: GameState) {
  return computeAirportEconomics(state);
}
