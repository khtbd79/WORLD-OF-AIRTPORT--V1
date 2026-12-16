import {
  getFacilityDef,
  getGroundEquipmentDef,
  getWorldAirportDef,
  WORLD_AIRPORTS,
} from '../data/airports';
import { getAircraftModel } from '../data/fleet';
import {
  AircraftCategory,
  AirlineContractProgress,
  AirlineContractTier,
  AirportEconomicsSummary,
  AirportGate,
  AirportStarTier,
  GameState,
  GroundEquipmentId,
  IncomingFlightCard,
  OwnedAircraft,
  OwnedAirport,
} from '../types/game';

export const MAX_PERMANENT_CREW = 500;
export const MAX_TOTAL_CREW = 503;
export const MAX_EQUIPMENT_PER_AIRPORT = 50;
export const DAILY_FREE_CREW_AMOUNT = 3;
export const DAILY_FREE_CREW_COOLDOWN_MS = 24 * 60 * 60 * 1000;

export const AIRCRAFT_CATEGORIES: AircraftCategory[] = [
  'A',
  'B',
  'C',
  'D',
  'E',
  'F',
  'G',
];

export function categoryIndex(cat: AircraftCategory): number {
  return AIRCRAFT_CATEGORIES.indexOf(cat);
}

export function getNextGateCategory(
  cat: AircraftCategory
): AircraftCategory | null {
  const idx = categoryIndex(cat);
  if (idx < 0 || idx >= AIRCRAFT_CATEGORIES.length - 1) return null;
  return AIRCRAFT_CATEGORIES[idx + 1];
}

export function getAirportGates(airport: OwnedAirport): AirportGate[] {
  if (Array.isArray(airport.gates) && airport.gates.length > 0) {
    return airport.gates;
  }
  return [{ id: 'G1', number: 1, category: 'A' }];
}

export function getHighestGateCategory(airport: OwnedAirport): AircraftCategory {
  const gates = getAirportGates(airport);
  let maxIdx = 0;
  for (const g of gates) {
    const idx = categoryIndex(g.category);
    if (idx > maxIdx) maxIdx = idx;
  }
  return AIRCRAFT_CATEGORIES[maxIdx] ?? 'A';
}

export function findFreeCompatibleGate(
  airport: OwnedAirport,
  queue: IncomingFlightCard[],
  requiredCategory: AircraftCategory,
  preferredGateId?: string
): { gate: AirportGate | null; hasAnyCompatible: boolean } {
  const gates = getAirportGates(airport);
  if (gates.length === 0) {
    return { gate: null, hasAnyCompatible: false };
  }

  const reqIdx = categoryIndex(requiredCategory);
  const busyGateIds = new Set(
    queue
      .filter(
        (f) =>
          (f.handlingStatus === 'runway_landing' ||
            f.handlingStatus === 'queued' ||
            f.handlingStatus === 'handling') &&
          f.assignedGateId
      )
      .map((f) => f.assignedGateId as string)
  );

  if (preferredGateId) {
    const preferred = gates.find(
      (g) => g.id === preferredGateId && !busyGateIds.has(g.id)
    );
    if (preferred) {
      return { gate: preferred, hasAnyCompatible: true };
    }
  }

  const compatibleFree = gates
    .filter((g) => categoryIndex(g.category) >= reqIdx && !busyGateIds.has(g.id))
    .sort((a, b) => categoryIndex(a.category) - categoryIndex(b.category))[0];

  if (compatibleFree) {
    return { gate: compatibleFree, hasAnyCompatible: true };
  }

  const anyFree = gates.find((g) => !busyGateIds.has(g.id)) ?? null;
  return { gate: anyFree, hasAnyCompatible: true };
}

export function getDailyFreeCrewStatus(
  state: GameState,
  now = Date.now()
): {
  availableCount: number;
  inUseFlightId: string | null;
  resetAt: number;
  msRemaining: number;
} {
  const inUseFlightId = state.dailyFreeCrewFlightId ?? null;
  if (inUseFlightId) {
    return {
      availableCount: 0,
      inUseFlightId,
      resetAt: state.dailyFreeCrewResetAt ?? 0,
      msRemaining: 0,
    };
  }
  const resetAt = state.dailyFreeCrewResetAt ?? 0;
  if (resetAt > now) {
    return {
      availableCount: 0,
      inUseFlightId: null,
      resetAt,
      msRemaining: resetAt - now,
    };
  }
  const count =
    resetAt > 0
      ? DAILY_FREE_CREW_AMOUNT
      : typeof state.dailyFreeCrewCount === 'number'
        ? state.dailyFreeCrewCount
        : DAILY_FREE_CREW_AMOUNT;
  return {
    availableCount: Math.max(0, count),
    inUseFlightId: null,
    resetAt: 0,
    msRemaining: 0,
  };
}

export function getEquipmentOwnedCount(
  airport: OwnedAirport,
  eqId: GroundEquipmentId
): number {
  const fromMap = airport.equipmentCounts?.[eqId];
  if (typeof fromMap === 'number' && Number.isFinite(fromMap)) {
    return Math.max(0, Math.min(MAX_EQUIPMENT_PER_AIRPORT, Math.floor(fromMap)));
  }
  return airport.ownedEquipment.includes(eqId) ? 1 : 0;
}

export function getStarMultiplier(star: AirportStarTier): number {
  if (star === 3) return 2.8;
  if (star === 2) return 1.75;
  return 1.0;
}

export function getAirportGatesCount(airport: OwnedAirport): number {
  return getAirportGates(airport).length;
}

export function computeGateUnlockCostForNumber(
  airport: OwnedAirport,
  gateNumber: number
): number {
  const starScale = airport.starTier === 3 ? 1.6 : airport.starTier === 2 ? 1.25 : 1.0;
  return Math.round(4500 * Math.max(1, gateNumber - 1) * starScale);
}

export function computeGateExpandCost(airport: OwnedAirport): number {
  const currentGates = getAirportGatesCount(airport);
  const starScale = airport.starTier === 3 ? 1.6 : airport.starTier === 2 ? 1.25 : 1.0;
  return Math.round(4500 * currentGates * starScale);
}

const GATE_UPGRADE_BASE_COST: Record<AircraftCategory, number | null> = {
  A: 3500,
  B: 9500,
  C: 24000,
  D: 58000,
  E: 140000,
  F: 320000,
  G: null,
};

export function computeGateCategoryUpgradeCost(
  airport: OwnedAirport,
  currentCategory: AircraftCategory
): number | null {
  const base = GATE_UPGRADE_BASE_COST[currentCategory];
  if (base === null) return null;
  const starScale = 1 + (airport.starTier - 1) * 0.3;
  return Math.round(base * starScale);
}

export function computeCrewHireCost(airport: OwnedAirport): number {
  const starScale = airport.starTier === 3 ? 1.8 : airport.starTier === 2 ? 1.35 : 1.0;
  return Math.round(2400 * Math.max(1, airport.permanentCrew) * starScale);
}

export function computeCrewRentCost(airport: OwnedAirport): number {
  return Math.round(260 * airport.starTier);
}

export function computeCrewShiftSalary(airport: OwnedAirport): number {
  const starScale = airport.starTier === 3 ? 1.6 : airport.starTier === 2 ? 1.25 : 1.0;
  return Math.round(airport.permanentCrew * 95 * starScale);
}

export function computeEquipmentShiftUpkeep(airport: OwnedAirport): number {
  const eqIds: GroundEquipmentId[] = [
    'gpu',
    'fuel_truck',
    'baggage_loader',
    'pushback_tug',
  ];
  return eqIds.reduce((sum, eqId) => {
    const count = getEquipmentOwnedCount(airport, eqId);
    return sum + count * getGroundEquipmentDef(eqId).shiftUpkeep;
  }, 0);
}

export function getAirportAvailableEquipment(
  airport: OwnedAirport
): Set<GroundEquipmentId> {
  const set = new Set<GroundEquipmentId>(airport.rentedEquipment);
  const eqIds: GroundEquipmentId[] = [
    'gpu',
    'fuel_truck',
    'baggage_loader',
    'pushback_tug',
  ];
  for (const eqId of eqIds) {
    if (getEquipmentOwnedCount(airport, eqId) > 0) {
      set.add(eqId);
    }
  }
  return set;
}

export function getAirportHandlingStats(
  airport: OwnedAirport,
  queue: IncomingFlightCard[]
) {
  const totalCrew = airport.permanentCrew;
  const busyCrew = queue
    .filter((f) => f.handlingStatus === 'handling')
    .reduce(
      (sum, f) =>
        sum +
        (f.usesDailyFreeCrew
          ? Math.max(0, f.requiredCrew - DAILY_FREE_CREW_AMOUNT)
          : f.requiredCrew),
      0
    );
  const freeCrew = Math.max(0, totalCrew - busyCrew);
  return { totalCrew, busyCrew, freeCrew };
}

export type HandlingStepId =
  | 'deboarding'
  | 'baggage_unload'
  | 'refuel'
  | 'cleaning'
  | 'cargo_load'
  | 'boarding';

export interface HandlingStepBreakdown {
  id: HandlingStepId;
  labelBn: string;
  labelEn: string;
  durationSec: number;
  startSec: number;
  endSec: number;
  remainingSec: number;
  status: 'done' | 'active' | 'pending';
}

export function getAircraftClassTierInfo(category: AircraftCategory): {
  tierKey: 'small' | 'medium' | 'large';
  labelBn: string;
  labelEn: string;
  shortBn: string;
  shortEn: string;
} {
  if (category === 'A' || category === 'B') {
    return {
      tierKey: 'small',
      labelBn: 'ক্লাস A–B (কম সময় · কম আয়)',
      labelEn: 'Class A–B (Short · Low Pay)',
      shortBn: 'A–B · ছোট',
      shortEn: 'A–B · Short',
    };
  }
  if (category === 'C' || category === 'D' || category === 'E') {
    return {
      tierKey: 'medium',
      labelBn: 'ক্লাস C–E (মাঝারি সময় · মাঝারি আয়)',
      labelEn: 'Class C–E (Medium · Balanced)',
      shortBn: 'C–E · মাঝারি',
      shortEn: 'C–E · Medium',
    };
  }
  return {
    tierKey: 'large',
    labelBn: 'ক্লাস F–G (বড় সময় · বেশি আয়)',
    labelEn: 'Class F–G (Large · High Pay)',
    shortBn: 'F–G · বড়',
    shortEn: 'F–G · Large',
  };
}

const HANDLING_STEP_WEIGHTS: Array<{
  id: HandlingStepId;
  labelBn: string;
  labelEn: string;
  cargoLabelBn?: string;
  cargoLabelEn?: string;
  weight: number;
  eqBoost?: GroundEquipmentId;
}> = [
  {
    id: 'deboarding',
    labelBn: 'অবতরণ',
    labelEn: 'Deboard',
    cargoLabelBn: 'র‍্যাম্প',
    cargoLabelEn: 'Ramp',
    weight: 0.11,
    eqBoost: 'gpu',
  },
  {
    id: 'baggage_unload',
    labelBn: 'আনলোড',
    labelEn: 'Unload',
    weight: 0.14,
    eqBoost: 'baggage_loader',
  },
  {
    id: 'refuel',
    labelBn: 'ফুয়েলিং',
    labelEn: 'Refuel',
    weight: 0.16,
    eqBoost: 'fuel_truck',
  },
  {
    id: 'cleaning',
    labelBn: 'ক্লিনিং',
    labelEn: 'Cleaning',
    cargoLabelBn: 'চেকিং',
    cargoLabelEn: 'Check',
    weight: 0.27,
  },
  {
    id: 'cargo_load',
    labelBn: 'লোডিং',
    labelEn: 'Loading',
    weight: 0.16,
    eqBoost: 'baggage_loader',
  },
  {
    id: 'boarding',
    labelBn: 'বোর্ডিং',
    labelEn: 'Boarding',
    cargoLabelBn: 'পুশব্যাক',
    cargoLabelEn: 'Pushback',
    weight: 0.16,
    eqBoost: 'pushback_tug',
  },
];

export function computeEffectiveHandlingMinutes(
  airport: OwnedAirport,
  baseMinutes: number,
  requiredEquipment: GroundEquipmentId[] = []
): number {
  const availableEq = getAirportAvailableEquipment(airport);
  let speedPct = 0;
  for (const eqId of availableEq) {
    const count = Math.max(1, getEquipmentOwnedCount(airport, eqId));
    speedPct += getGroundEquipmentDef(eqId).timeBonusPct + (count - 1);
  }
  if (airport.starTier === 2) speedPct += 5;
  if (airport.starTier === 3) speedPct += 10;

  // Missing required equipment doesn't block handling — manual servicing simply takes longer
  let manualPenaltyPct = 0;
  for (const reqEq of requiredEquipment) {
    if (!availableEq.has(reqEq)) {
      manualPenaltyPct += 25;
    }
  }

  const netSpeedPct = Math.min(55, speedPct) - manualPenaltyPct;
  const effective = baseMinutes * (1 - netSpeedPct / 100);
  return Math.max(1, Math.round(effective * 10) / 10);
}

export function computeHandlingStepBreakdown(
  airport: OwnedAirport,
  flight: IncomingFlightCard,
  msPerGameMinute: number,
  now = Date.now()
): {
  totalGameSec: number;
  remainingGameSec: number;
  steps: HandlingStepBreakdown[];
} {
  const availableEq = getAirportAvailableEquipment(airport);
  const effMinutes = computeEffectiveHandlingMinutes(
    airport,
    flight.handlingMinutes,
    flight.requiredEquipment
  );
  const totalGameSec = Math.max(30, Math.round(effMinutes * 60));

  // Distribute totalGameSec across the 6 handling steps; steps whose equipment is missing take slightly more share
  const rawWeights = HANDLING_STEP_WEIGHTS.map((step) => {
    const needsEq =
      step.eqBoost && flight.requiredEquipment.includes(step.eqBoost);
    const hasEq = step.eqBoost ? availableEq.has(step.eqBoost) : true;
    const eqFactor = needsEq && !hasEq ? 1.2 : hasEq && step.eqBoost ? 0.94 : 1.0;
    return step.weight * eqFactor;
  });
  const weightSum = rawWeights.reduce((a, b) => a + b, 0);

  let allocated = 0;
  const durations = rawWeights.map((w, idx) => {
    if (idx === rawWeights.length - 1) {
      return Math.max(4, totalGameSec - allocated);
    }
    const sec = Math.max(4, Math.round((w / weightSum) * totalGameSec));
    allocated += sec;
    return sec;
  });

  const isCargo = flight.role === 'cargo';
  const isDone = flight.handlingStatus === 'done';
  const isHandling =
    flight.handlingStatus === 'handling' &&
    typeof flight.handlingStartedAt === 'number' &&
    typeof flight.handlingEndsAt === 'number';

  let elapsedGameSec = 0;
  let remainingGameSec = totalGameSec;
  if (isDone) {
    elapsedGameSec = totalGameSec;
    remainingGameSec = 0;
  } else if (isHandling && flight.handlingStartedAt && flight.handlingEndsAt) {
    const totalMs = Math.max(1, flight.handlingEndsAt - flight.handlingStartedAt);
    const elapsedFrac = Math.max(
      0,
      Math.min(1, (now - flight.handlingStartedAt) / totalMs)
    );
    elapsedGameSec = elapsedFrac * totalGameSec;
    const remMs = Math.max(0, flight.handlingEndsAt - now);
    remainingGameSec = Math.ceil((remMs / msPerGameMinute) * 60);
  }

  let cursor = 0;
  const steps: HandlingStepBreakdown[] = HANDLING_STEP_WEIGHTS.map((meta, idx) => {
    const durationSec = durations[idx];
    const startSec = cursor;
    const endSec = cursor + durationSec;
    cursor = endSec;

    let status: 'done' | 'active' | 'pending' = 'pending';
    let remainingSec = durationSec;

    if (isDone) {
      status = 'done';
      remainingSec = 0;
    } else if (isHandling) {
      if (elapsedGameSec >= endSec) {
        status = 'done';
        remainingSec = 0;
      } else if (elapsedGameSec >= startSec) {
        status = 'active';
        remainingSec = Math.max(1, Math.ceil(endSec - elapsedGameSec));
      } else {
        status = 'pending';
        remainingSec = durationSec;
      }
    }

    return {
      id: meta.id,
      labelBn: isCargo && meta.cargoLabelBn ? meta.cargoLabelBn : meta.labelBn,
      labelEn: isCargo && meta.cargoLabelEn ? meta.cargoLabelEn : meta.labelEn,
      durationSec,
      startSec,
      endSec,
      remainingSec,
      status,
    };
  });

  return { totalGameSec, remainingGameSec, steps };
}

export function getAirportFlightBonusMultiplier(airport: OwnedAirport): number {
  let pct = 0;
  for (const fid of airport.facilitiesInstalled) {
    pct += getFacilityDef(fid).flightBonusPct;
  }
  return 1 + pct / 100;
}

export function computeAirportShiftPassiveIncome(airport: OwnedAirport): number {
  const def = getWorldAirportDef(airport.id);
  const starMult = getStarMultiplier(airport.starTier);
  const gateMult = 1 + (airport.gatesLevel - 1) * 0.2;
  let facilitySum = 0;
  for (const fid of airport.facilitiesInstalled) {
    facilitySum += getFacilityDef(fid).shiftIncome;
  }
  return Math.round(def.basePassiveShiftIncome * starMult * gateMult + facilitySum);
}

export function computeAirportShiftUpkeep(airport: OwnedAirport): number {
  const def = getWorldAirportDef(airport.id);
  const starScale = airport.starTier === 3 ? 2.25 : airport.starTier === 2 ? 1.5 : 1.0;
  const gateScale = 1 + (airport.gatesLevel - 1) * 0.14;
  const baseUpkeep = def.baseShiftUpkeep * starScale * gateScale;
  const crewSalary = computeCrewShiftSalary(airport);
  const eqUpkeep = computeEquipmentShiftUpkeep(airport);
  return Math.round(baseUpkeep + crewSalary + eqUpkeep);
}

export function computeAircraftShiftIncome(state: GameState, plane: OwnedAircraft): number {
  const model = getAircraftModel(plane.modelId);
  const airport =
    state.airports.find((a) => a.id === plane.assignedAirportId) ?? state.airports[0];
  const starMult = airport ? getStarMultiplier(airport.starTier) : 1.0;
  const facilityMult = airport ? getAirportFlightBonusMultiplier(airport) : 1.0;
  const upgradeMult = 1 + (plane.upgradeLevel - 1) * 0.25;
  return Math.round(model.shiftFlightIncome * starMult * facilityMult * upgradeMult);
}

export function computeAircraftShiftUpkeep(plane: OwnedAircraft): number {
  const model = getAircraftModel(plane.modelId);
  return model.shiftUpkeep;
}

export function computeAirportEconomics(state: GameState): AirportEconomicsSummary {
  const fleetValue = state.aircraft.reduce((sum, p) => sum + p.currentValue, 0);
  const totalGates = state.airports.reduce((sum, a) => sum + getAirportGatesCount(a), 0);
  const passiveFleetIncomePerShift = state.aircraft.reduce(
    (sum, p) => sum + computeAircraftShiftIncome(state, p),
    0
  );
  const facilityIncomePerShift = state.airports.reduce(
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
  const totalUpkeepPerShift = airportUpkeep + fleetUpkeep;
  const estimatedNetPerShift =
    passiveFleetIncomePerShift + facilityIncomePerShift - totalUpkeepPerShift;

  const threeStarAirportsCount = state.airports.filter((a) => a.starTier === 3).length;
  const totalFlightsHandledAllTime = state.airports.reduce(
    (sum, a) => sum + a.flightsHandledTotal,
    0
  );

  return {
    cash: Math.round(state.cash),
    fleetValue: Math.round(fleetValue),
    airportsCount: state.airports.length,
    totalAirportsInWorld: WORLD_AIRPORTS.length,
    threeStarAirportsCount,
    fleetCount: state.aircraft.length,
    totalGates,
    passiveFleetIncomePerShift,
    facilityIncomePerShift,
    totalUpkeepPerShift,
    estimatedNetPerShift,
    totalFlightsHandledAllTime,
  };
}

export const CONTRACT_CYCLES_PER_TIER = 10;
export const STAR_2_LEVEL = 5;
export const STAR_3_LEVEL = 10;

export function getXpNeededForLevel(level: number): number {
  if (level <= 1) return 100;
  return Math.round(100 + (level - 1) * 60 + Math.pow(level - 1, 2) * 20);
}

export function getTotalXpForLevelStart(targetLevel: number): number {
  let sum = 0;
  for (let lv = 1; lv < targetLevel; lv++) {
    sum += getXpNeededForLevel(lv);
  }
  return sum;
}

export function getAirportLevelInfo(airport: OwnedAirport): {
  xp: number;
  level: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
  levelProgressPct: number;
  starProgressPct: number;
  targetStarTier: AirportStarTier;
} {
  const totalXp = Math.max(0, Math.round(airport.xp ?? 0));
  let level = 1;
  let remaining = totalXp;
  let needed = getXpNeededForLevel(level);

  while (remaining >= needed && level < 99) {
    remaining -= needed;
    level += 1;
    needed = getXpNeededForLevel(level);
  }

  const levelProgressPct = Math.max(
    0,
    Math.min(100, Math.round((remaining / Math.max(1, needed)) * 100))
  );

  const targetStarTier: AirportStarTier =
    level >= STAR_3_LEVEL ? 3 : level >= STAR_2_LEVEL ? 2 : 1;

  let starProgressPct = levelProgressPct;
  if (airport.starTier === 1) {
    const startXp = 0;
    const endXp = getTotalXpForLevelStart(STAR_2_LEVEL);
    starProgressPct = Math.max(
      0,
      Math.min(100, Math.round(((totalXp - startXp) / Math.max(1, endXp - startXp)) * 100))
    );
  } else if (airport.starTier === 2) {
    const startXp = getTotalXpForLevelStart(STAR_2_LEVEL);
    const endXp = getTotalXpForLevelStart(STAR_3_LEVEL);
    starProgressPct = Math.max(
      0,
      Math.min(100, Math.round(((totalXp - startXp) / Math.max(1, endXp - startXp)) * 100))
    );
  }

  return {
    xp: totalXp,
    level,
    xpIntoLevel: remaining,
    xpForNextLevel: needed,
    levelProgressPct,
    starProgressPct,
    targetStarTier,
  };
}

export function getAirportReputation(airport: OwnedAirport): number {
  return Math.max(0, Math.min(100, Math.round(airport.reputation ?? 68)));
}

export function getFlightContractKey(
  airlineNameEn: string,
  aircraftCode: string
): string {
  return `${airlineNameEn}::${aircraftCode}`;
}

export function getAirportContractProgress(
  airport: OwnedAirport,
  contractKey: string
): AirlineContractProgress {
  const entry = airport.contractProgress?.[contractKey];
  if (!entry) return { tier: 1, cycles: 0 };
  const tier = Math.max(1, Math.min(5, entry.tier)) as AirlineContractTier;
  const cycles = Math.max(0, Math.min(CONTRACT_CYCLES_PER_TIER - 1, entry.cycles));
  return { tier, cycles };
}

const XP_CATEGORY_SCALE: Record<AircraftCategory, number> = {
  A: 1.0,
  B: 1.2,
  C: 1.4,
  D: 1.6,
  E: 1.85,
  F: 2.1,
  G: 2.4,
};

export function computeFlightXpBreakdown(
  tier: AirlineContractTier,
  category: AircraftCategory,
  isUniqueArrival = false
): {
  perFlightXp: number;
  tierCompletionBonusXp: number;
  uniqueBonusXp: number;
} {
  const catScale = XP_CATEGORY_SCALE[category] ?? 1.0;
  const perFlightBaseByTier: Record<AirlineContractTier, number> = {
    1: 18,
    2: 32,
    3: 52,
    4: 80,
    5: 115,
  };
  const tierMilestoneByTier: Record<AirlineContractTier, number> = {
    1: 90,
    2: 220,
    3: 420,
    4: 700,
    5: 1050,
  };
  const perFlightXp = Math.round(perFlightBaseByTier[tier] * catScale);
  const tierCompletionBonusXp = Math.round(tierMilestoneByTier[tier] * catScale);
  const uniqueBonusXp = isUniqueArrival
    ? Math.round((220 + tier * 60) * catScale)
    : 0;
  return { perFlightXp, tierCompletionBonusXp, uniqueBonusXp };
}

