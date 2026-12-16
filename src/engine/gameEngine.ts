import {
  getFacilityDef,
  getWorldAirportDef,
  WORLD_AIRPORTS,
} from '../data/airports';
import { AIRCRAFT_CATALOG, getAircraftModel } from '../data/fleet';
import {
  AirportStarTier,
  GameState,
  IncomingFlightCard,
  OwnedAircraft,
  OwnedAirport,
  ShiftSummary,
  TransactionRecord,
} from '../types/game';
import {
  computeAircraftShiftIncome,
  computeAircraftShiftUpkeep,
  computeAirportEconomics,
  getAirportFlightBonusMultiplier,
  computeAirportShiftPassiveIncome,
  computeAirportShiftUpkeep,
  getAirportGatesCount,
  getStarMultiplier,
} from './finance';
import { seededRand, uid } from './prng';

export interface EngineResult {
  state: GameState;
  ok: boolean;
  messageBn: string;
  messageEn: string;
  shiftSummary?: ShiftSummary;
}

const VISITING_AIRLINES = [
  { bn: 'বেঙ্গল স্কাইওয়েজ', en: 'Bengal Skyways' },
  { bn: 'এশিয়া জেট', en: 'Asia Jet' },
  { bn: 'গ্লোবাল কার্গো লাইন', en: 'Global Cargo Line' },
  { bn: 'সিল্করুট এয়ার', en: 'SilkRoute Air' },
  { bn: 'হিমালয়া উইংস', en: 'Himalaya Wings' },
  { bn: 'অ্যারো এক্সপ্রেস', en: 'Aero Express' },
];

const ORIGIN_IATAS = ['DAC', 'KTM', 'DEL', 'BKK', 'DXB', 'SIN', 'IST', 'HND', 'LHR', 'JFK'];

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
  const starMult = getStarMultiplier(airport.starTier);
  const facilityMult = getAirportFlightBonusMultiplier(airport);

  const count = Math.min(8, 3 + airport.starTier + Math.floor(airport.gatesLevel / 2));
  const assignedPlanes = aircraft.filter((p) => p.assignedAirportId === airport.id);

  const cards: IncomingFlightCard[] = [];
  for (let i = 0; i < count; i++) {
    const isOwnFleet = i < assignedPlanes.length;
    const ownPlane = isOwnFleet ? assignedPlanes[i] : null;
    const eligibleModels = AIRCRAFT_CATALOG.filter(
      (m) => m.minAirportStar <= airport.starTier
    );
    const model = ownPlane
      ? getAircraftModel(ownPlane.modelId)
      : eligibleModels[Math.floor(rng() * eligibleModels.length)] ?? AIRCRAFT_CATALOG[0];

    const airline = isOwnFleet
      ? { bn: 'আমার এয়ারলাইন', en: 'My Airline' }
      : VISITING_AIRLINES[Math.floor(rng() * VISITING_AIRLINES.length)];

    const originChoices = ORIGIN_IATAS.filter((c) => c !== airport.iata);
    const originIata = originChoices[Math.floor(rng() * originChoices.length)] ?? 'DAC';

    const jitter = 0.9 + rng() * 0.25;
    const ownBonus = ownPlane ? 1.25 + (ownPlane.upgradeLevel - 1) * 0.2 : 1.0;
    const grossPayout = Math.round(
      def.baseFlightIncome * starMult * facilityMult * ownBonus * jitter +
        (model.minAirportStar - 1) * 320
    );
    const serviceCost = Math.round(grossPayout * 0.22);
    const netIncome = Math.max(250, grossPayout - serviceCost);

    const passengers =
      model.role === 'cargo'
        ? 0
        : Math.max(8, Math.round(model.passengersPerFlight * (0.72 + rng() * 0.25)));
    const cargoTons =
      model.role === 'cargo'
        ? Math.round(12 + model.minAirportStar * 18 + rng() * 14)
        : Math.round(1 + rng() * 4);

    const flightNum = 100 + ((shift * 19 + i * 23 + Math.floor(rng() * 40)) % 890);

    cards.push({
      id: uid(`flt_${shift}_${airport.iata}_${i}`),
      flightCode: isOwnFleet ? `MY-${flightNum}` : `WOA-${flightNum}`,
      airlineNameBn: airline.bn,
      airlineNameEn: airline.en,
      aircraftCode: model.code,
      aircraftNameBn: model.nameBn,
      aircraftNameEn: model.nameEn,
      role: model.role,
      originIata,
      destinationIata: airport.iata,
      passengers,
      cargoTons,
      serviceCost,
      grossPayout,
      netIncome,
      isOwnFleet,
    });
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
    starTier: 1, // Always starts as 1-Star Local!
    gatesLevel: 1,
    facilitiesInstalled: [],
    flightsHandledTotal: 0,
    totalEarned: 0,
    unlockedAtShift: 1,
  };

  // Free tiny starter aircraft so the player immediately sees their own plane arriving & earning!
  const starterModel = getAircraftModel('cessna_prop');
  const starterPlane: OwnedAircraft = {
    id: uid('plane'),
    modelId: starterModel.id,
    registration: `S2-${starterDef.iata}01`,
    assignedAirportId: starterAirport.id,
    purchasePrice: starterModel.purchasePrice,
    currentValue: Math.round(starterModel.purchasePrice * 0.85),
    upgradeLevel: 1,
    totalFlightsCompleted: 0,
  };

  const initialFlights = generateIncomingFlightsForAirport(
    1,
    seed,
    starterAirport,
    [starterPlane]
  );

  const startingCash = 1200;

  const baseState: GameState = {
    gameId: uid('woa'),
    seed,
    currentShift: 1,
    cash: startingCash,
    activeAirportId: starterAirport.id,
    airports: [starterAirport],
    aircraft: [starterPlane],
    incomingFlights: initialFlights,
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
    `${starterDef.nameBn} (${starterDef.iata}) — ১ স্টার আঞ্চলিক এয়ারপোর্ট ফ্রি চালু`,
    `Launched free 1-Star Local hub: ${starterDef.nameEn} (${starterDef.iata})`,
    startingCash,
    startingCash
  );

  return baseState;
}

export function serviceFlight(state: GameState, flightId: string): EngineResult {
  if (state.handledFlightIdsThisShift.includes(flightId)) {
    return { state, ok: false, messageBn: 'ইতিমধ্যে সার্ভিস দেওয়া হয়েছে।', messageEn: 'Already serviced.' };
  }
  const flight = state.incomingFlights.find((f) => f.id === flightId);
  if (!flight) {
    return { state, ok: false, messageBn: 'ফ্লাইট পাওয়া যায়নি।', messageEn: 'Flight not found.' };
  }
  if (state.cash < flight.serviceCost) {
    return {
      state,
      ok: false,
      messageBn: `গ্রাউন্ড সার্ভিসিংয়ের জন্য $${flight.serviceCost} প্রয়োজন।`,
      messageEn: `Need $${flight.serviceCost} for ground handling.`,
    };
  }

  const nextCash = Math.round(state.cash + flight.netIncome);
  const nextAirports = state.airports.map((ap) =>
    ap.iata === flight.destinationIata
      ? {
          ...ap,
          flightsHandledTotal: ap.flightsHandledTotal + 1,
          totalEarned: ap.totalEarned + flight.netIncome,
        }
      : ap
  );

  const nextState: GameState = {
    ...state,
    cash: nextCash,
    airports: nextAirports,
    handledFlightIdsThisShift: [...state.handledFlightIdsThisShift, flightId],
    shiftHandlingProfit: state.shiftHandlingProfit + flight.netIncome,
    shiftFlightsCount: state.shiftFlightsCount + 1,
    shiftPassengersCount: state.shiftPassengersCount + flight.passengers,
    transactions: addTransaction(
      state,
      'Flight Service',
      `${flight.flightCode} (${flight.aircraftCode}) → +$${flight.netIncome.toLocaleString()}`,
      `${flight.flightCode} (${flight.aircraftCode}) serviced → +$${flight.netIncome.toLocaleString()}`,
      flight.netIncome,
      nextCash
    ),
  };

  return {
    state: nextState,
    ok: true,
    messageBn: `${flight.flightCode} সার্ভিস সম্পন্ন! +$${flight.netIncome.toLocaleString()} আয় হয়েছে।`,
    messageEn: `${flight.flightCode} serviced! Earned +$${flight.netIncome.toLocaleString()}.`,
  };
}

export function serviceAllFlights(state: GameState): EngineResult {
  const remaining = state.incomingFlights.filter(
    (f) => !state.handledFlightIdsThisShift.includes(f.id)
  );
  if (remaining.length === 0) {
    return { state, ok: false, messageBn: 'সার্ভিস দেওয়ার মতো ফ্লাইট বাকি নেই।', messageEn: 'No remaining flights.' };
  }

  let current = state;
  let servicedCount = 0;
  let totalProfit = 0;

  for (const flight of remaining) {
    if (current.cash < flight.serviceCost) break;
    const res = serviceFlight(current, flight.id);
    if (res.ok) {
      current = res.state;
      servicedCount += 1;
      totalProfit += flight.netIncome;
    }
  }

  if (servicedCount === 0) {
    return {
      state,
      ok: false,
      messageBn: 'গ্রাউন্ড সার্ভিসিংয়ের জন্য পর্যাপ্ত নগদ নেই।',
      messageEn: 'Insufficient cash for ground servicing.',
    };
  }

  return {
    state: current,
    ok: true,
    messageBn: `${servicedCount}টি ফ্লাইট একসাথে সার্ভিস সম্পন্ন (+$${totalProfit.toLocaleString()})!`,
    messageEn: `Serviced ${servicedCount} flights (+$${totalProfit.toLocaleString()})!`,
  };
}

export function advanceShift(state: GameState): EngineResult {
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

  const updatedAirports = state.airports.map((ap) => {
    const apIncome = computeAirportShiftPassiveIncome(ap);
    const assignedFlights = updatedAircraft
      .filter((p) => p.assignedAirportId === ap.id)
      .reduce((s, p) => s + getAircraftModel(p.modelId).flightsPerShift, 0);
    return {
      ...ap,
      flightsHandledTotal: ap.flightsHandledTotal + assignedFlights,
      totalEarned: ap.totalEarned + apIncome,
    };
  });

  const nextShift = state.currentShift + 1;
  const activeAp =
    updatedAirports.find((a) => a.id === state.activeAirportId) ?? updatedAirports[0];

  const nextFlights = generateIncomingFlightsForAirport(
    nextShift,
    state.seed,
    activeAp,
    updatedAircraft
  );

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
    handledFlightIdsThisShift: [],
    shiftHandlingProfit: 0,
    shiftFlightsCount: 0,
    shiftPassengersCount: 0,
    empireCompleted: state.empireCompleted || justCompletedEmpire,
    shiftHistory: [...state.shiftHistory, historyEntry].slice(-48),
    transactions: addTransaction(
      state,
      'Shift Settlement',
      `শিফট ${state.currentShift} বিমান ও টার্মিনাল আয় জমা`,
      `Shift ${state.currentShift} fleet & terminal settlement`,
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
    messageBn: `শিফট ${nextShift} শুরু! ফ্লিট ও টার্মিনাল আয় জমা হয়েছে।`,
    messageEn: `Shift ${nextShift} started! Fleet & terminal earnings credited.`,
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
  const newQueue = generateIncomingFlightsForAirport(
    state.currentShift,
    state.seed,
    target,
    state.aircraft
  );
  return {
    state: {
      ...state,
      activeAirportId: airportId,
      incomingFlights: newQueue,
      handledFlightIdsThisShift: [],
    },
    ok: true,
    messageBn: `${def.nameBn} (${def.iata})-এ কন্ট্রোল টাওয়ার স্থানান্তর করা হয়েছে।`,
    messageEn: `Switched tower operations to ${def.nameEn} (${def.iata}).`,
  };
}

export function upgradeAirportStar(state: GameState, airportId: string): EngineResult {
  const ap = state.airports.find((a) => a.id === airportId);
  if (!ap) return { state, ok: false, messageBn: 'পাওয়া যায়নি।', messageEn: 'Not found.' };
  if (ap.starTier >= 3) {
    return {
      state,
      ok: false,
      messageBn: 'এই এয়ারপোর্টটি ইতিমধ্যে ৩-স্টার আন্তর্জাতিক মানের!',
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
  const updatedAirports = state.airports.map((a) =>
    a.id === airportId ? { ...a, starTier: nextTier } : a
  );
  const updatedActive = updatedAirports.find((a) => a.id === state.activeAirportId) ?? updatedAirports[0];

  const tierLabelBn = nextTier === 2 ? '২-স্টার রিজিয়নাল' : '৩-স্টার আন্তর্জাতিক';
  const tierLabelEn = nextTier === 2 ? '2-Star Regional' : '3-Star International';

  return {
    state: {
      ...state,
      cash: nextCash,
      airports: updatedAirports,
      incomingFlights:
        state.activeAirportId === airportId
          ? generateIncomingFlightsForAirport(
              state.currentShift,
              state.seed,
              updatedActive,
              state.aircraft
            )
          : state.incomingFlights,
      transactions: addTransaction(
        state,
        'Star Upgrade',
        `${def.nameBn} → ${tierLabelBn} আপগ্রেড`,
        `${def.nameEn} upgraded to ${tierLabelEn}`,
        -cost,
        nextCash
      ),
    },
    ok: true,
    messageBn: `অভিনন্দন! ${def.nameBn} এখন ${tierLabelBn} এয়ারপোর্ট!`,
    messageEn: `Congratulations! ${def.nameEn} is now a ${tierLabelEn} airport!`,
  };
}

export function expandAirportGates(state: GameState, airportId: string): EngineResult {
  const ap = state.airports.find((a) => a.id === airportId);
  if (!ap) return { state, ok: false, messageBn: 'পাওয়া যায়নি।', messageEn: 'Not found.' };
  if (ap.gatesLevel >= 6) {
    return { state, ok: false, messageBn: 'গেট সর্বোচ্চ পর্যায়ে আছে।', messageEn: 'Gates maxed.' };
  }
  const def = getWorldAirportDef(airportId);
  const cost = Math.round(3200 * ap.gatesLevel * ap.starTier);
  if (state.cash < cost) {
    return {
      state,
      ok: false,
      messageBn: `গেট বাড়াতে $${cost.toLocaleString()} প্রয়োজন।`,
      messageEn: `Need $${cost.toLocaleString()} to expand gates.`,
    };
  }
  const nextCash = Math.round(state.cash - cost);
  return {
    state: {
      ...state,
      cash: nextCash,
      airports: state.airports.map((a) =>
        a.id === airportId ? { ...a, gatesLevel: a.gatesLevel + 1 } : a
      ),
      transactions: addTransaction(
        state,
        'Gate Expansion',
        `${def.iata} গেট সম্প্রসারণ (লেভেল ${ap.gatesLevel + 1})`,
        `${def.iata} gate expansion (Lv ${ap.gatesLevel + 1})`,
        -cost,
        nextCash
      ),
    },
    ok: true,
    messageBn: `${def.iata}-তে নতুন গেট যুক্ত হয়েছে!`,
    messageEn: `Added new gates at ${def.iata}!`,
  };
}

export function buyWorldAirport(state: GameState, airportId: string): EngineResult {
  if (state.airports.some((a) => a.id === airportId)) {
    return { state, ok: false, messageBn: 'আপনি ইতিমধ্যে এই এয়ারপোর্ট কিনেছেন।', messageEn: 'Already owned.' };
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
    starTier: 1, // Every newly purchased airport starts at 1-Star Local!
    gatesLevel: 1,
    facilitiesInstalled: [],
    flightsHandledTotal: 0,
    totalEarned: 0,
    unlockedAtShift: state.currentShift,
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
      handledFlightIdsThisShift: [],
      transactions: addTransaction(
        state,
        'Buy Airport',
        `নতুন এয়ারপোর্ট ক্রয়: ${def.nameBn} (${def.iata}) — ১ স্টার`,
        `Purchased airport: ${def.nameEn} (${def.iata}) — 1-Star Local`,
        -def.unlockPrice,
        nextCash
      ),
    },
    ok: true,
    messageBn: `${def.nameBn} (${def.iata}) কেনা সম্পন্ন! এখন এটি ১-স্টার আঞ্চলিক হিসেবে চালু।`,
    messageEn: `Purchased ${def.nameEn} (${def.iata})! Now open as a 1-Star Local airport.`,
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
      messageBn: `এই বিমান পরিচালনার জন্য অন্তত ${model.minAirportStar}-স্টার এয়ারপোর্ট প্রয়োজন।`,
      messageEn: `Requires at least a ${model.minAirportStar}-Star airport first.`,
    };
  }

  const totalGates = state.airports.reduce((sum, a) => sum + getAirportGatesCount(a), 0);
  if (state.aircraft.length >= totalGates) {
    return {
      state,
      ok: false,
      messageBn: 'সব গেট পূর্ণ! নতুন বিমান রাখতে গেট বাড়ান অথবা নতুন এয়ারপোর্ট কিনুন।',
      messageEn: 'All gates full! Expand gates or buy another airport.',
    };
  }

  if (state.cash < model.purchasePrice) {
    return {
      state,
      ok: false,
      messageBn: 'এই বিমান কেনার জন্য পর্যাপ্ত তহবিল নেই।',
      messageEn: 'Insufficient funds to buy this aircraft.',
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
    currentValue: Math.round(model.purchasePrice * 0.85),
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
        `বিমান ক্রয়: ${model.nameBn} (${chosenAirport.iata})`,
        `Bought aircraft: ${model.nameEn} (${chosenAirport.iata})`,
        -model.purchasePrice,
        nextCash
      ),
    },
    ok: true,
    messageBn: `${model.nameBn} এখন ${chosenAirport.iata}-তে ফ্লাইট শুরু করেছে!`,
    messageEn: `${model.nameEn} is now flying out of ${chosenAirport.iata}!`,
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
    messageBn: `${model.code} এখন ${ap.iata} থেকে ফ্লাইট পরিচালনা করছে।`,
    messageEn: `${model.code} reassigned to ${ap.iata}.`,
  };
}

export function upgradeAircraft(state: GameState, planeId: string): EngineResult {
  const plane = state.aircraft.find((p) => p.id === planeId);
  if (!plane) return { state, ok: false, messageBn: 'পাওয়া যায়নি।', messageEn: 'Not found.' };
  if (plane.upgradeLevel >= 3) {
    return { state, ok: false, messageBn: 'সর্বোচ্চ লেভেলে আছে।', messageEn: 'Already maxed.' };
  }
  const model = getAircraftModel(plane.modelId);
  const cost = Math.round(model.purchasePrice * 0.35 * plane.upgradeLevel);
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
              currentValue: Math.round(p.currentValue + cost * 0.7),
            }
          : p
      ),
      transactions: addTransaction(
        state,
        'Aircraft Upgrade',
        `${model.code} আপগ্রেড (লেভেল ${plane.upgradeLevel + 1})`,
        `${model.code} upgraded (Lv ${plane.upgradeLevel + 1})`,
        -cost,
        nextCash
      ),
    },
    ok: true,
    messageBn: `${model.code} আপগ্রেড হয়েছে (+২৫% আয়)!`,
    messageEn: `${model.code} upgraded (+25% income)!`,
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
        `${model.code} (${plane.registration}) বিক্রি`,
        `Sold ${model.code} (${plane.registration})`,
        plane.currentValue,
        nextCash
      ),
    },
    ok: true,
    messageBn: `${model.code} বিক্রি হয়েছে (+$${plane.currentValue.toLocaleString()})।`,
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
      messageBn: `এটি নির্মাণের জন্য এয়ারপোর্টটি অন্তত ${fac.minAirportStar}-স্টার হতে হবে।`,
      messageEn: `Airport must be ${fac.minAirportStar}-Star to build this.`,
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
        `${def.iata}-এ ${fac.nameBn} নির্মাণ`,
        `Built ${fac.nameEn} at ${def.iata}`,
        -fac.buildCost,
        nextCash
      ),
    },
    ok: true,
    messageBn: `${fac.nameBn} (${def.iata}) চালু হয়েছে!`,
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
