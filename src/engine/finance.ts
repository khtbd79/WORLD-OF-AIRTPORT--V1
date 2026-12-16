import { getFacilityDef, getWorldAirportDef, WORLD_AIRPORTS } from '../data/airports';
import { getAircraftModel } from '../data/fleet';
import {
  AirportEconomicsSummary,
  AirportStarTier,
  GameState,
  OwnedAircraft,
  OwnedAirport,
} from '../types/game';

export function getStarMultiplier(star: AirportStarTier): number {
  if (star === 3) return 3.1;
  if (star === 2) return 1.85;
  return 1.0;
}

export function getAirportGatesCount(airport: OwnedAirport): number {
  return 2 + airport.starTier + (airport.gatesLevel - 1) * 2;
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
  const gateMult = 1 + (airport.gatesLevel - 1) * 0.22;
  let facilitySum = 0;
  for (const fid of airport.facilitiesInstalled) {
    facilitySum += getFacilityDef(fid).shiftIncome;
  }
  return Math.round(def.basePassiveShiftIncome * starMult * gateMult + facilitySum);
}

export function computeAirportShiftUpkeep(airport: OwnedAirport): number {
  const def = getWorldAirportDef(airport.id);
  const starScale = airport.starTier === 3 ? 2.1 : airport.starTier === 2 ? 1.45 : 1.0;
  const gateScale = 1 + (airport.gatesLevel - 1) * 0.12;
  return Math.round(def.baseShiftUpkeep * starScale * gateScale);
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
