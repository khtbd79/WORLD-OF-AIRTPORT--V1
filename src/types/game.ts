export type GameScreen =
  | 'MENU'
  | 'AIRPORT_SELECT'
  | 'HOW_TO_PLAY'
  | 'SETTINGS'
  | 'ABOUT'
  | 'PLAYING';

export type NavSection =
  | 'tower'
  | 'airports'
  | 'fleet'
  | 'facilities'
  | 'reports';

export type LanguageCode = 'bn' | 'en';

export type AirportStarTier = 1 | 2 | 3; // 1 = আঞ্চলিক (Local), 2 = রিজিয়নাল (Regional), 3 = আন্তর্জাতিক (International)
export type AircraftRole = 'passenger' | 'cargo' | 'vip';

export interface GameSettings {
  soundEnabled: boolean;
  language: LanguageCode;
  autoShowShiftSummary: boolean;
}

export interface AirportDefinition {
  id: string;
  iata: string;
  nameBn: string;
  nameEn: string;
  cityBn: string;
  cityEn: string;
  countryBn: string;
  countryEn: string;
  descBn: string;
  descEn: string;
  isFreeStarter: boolean;
  unlockPrice: number; // 0 for starter airport, fixed price for all others
  tier2UpgradeCost: number; // Cost to upgrade 1-Star -> 2-Star Regional
  tier3UpgradeCost: number; // Cost to upgrade 2-Star -> 3-Star International
  baseFlightIncome: number; // Base income per incoming flight at 1-Star
  basePassiveShiftIncome: number; // Base terminal income per shift at 1-Star
  baseShiftUpkeep: number; // Base airport upkeep per shift
  accentColor: string;
}

export interface OwnedAirport {
  id: string;
  iata: string;
  starTier: AirportStarTier; // Always starts at 1
  gatesLevel: number; // 1..6 (adds extra gates & flights per shift)
  facilitiesInstalled: string[]; // IDs of facilities built at this airport
  flightsHandledTotal: number;
  totalEarned: number;
  unlockedAtShift: number;
}

export interface AircraftModel {
  id: string;
  code: string;
  nameBn: string;
  nameEn: string;
  role: AircraftRole;
  minAirportStar: AirportStarTier; // 1 = Local, 2 = Regional, 3 = International
  purchasePrice: number;
  shiftFlightIncome: number;
  shiftUpkeep: number;
  flightsPerShift: number;
  passengersPerFlight: number;
  descBn: string;
  descEn: string;
}

export interface OwnedAircraft {
  id: string;
  modelId: string;
  registration: string;
  assignedAirportId: string;
  purchasePrice: number;
  currentValue: number;
  upgradeLevel: number; // 1..3 (+25% income per level)
  totalFlightsCompleted: number;
}

export interface AirportFacilityDef {
  id: string;
  nameBn: string;
  nameEn: string;
  descBn: string;
  descEn: string;
  minAirportStar: AirportStarTier;
  buildCost: number;
  shiftIncome: number;
  flightBonusPct: number;
}

export interface IncomingFlightCard {
  id: string;
  flightCode: string;
  airlineNameBn: string;
  airlineNameEn: string;
  aircraftCode: string;
  aircraftNameBn: string;
  aircraftNameEn: string;
  role: AircraftRole;
  originIata: string;
  destinationIata: string;
  passengers: number;
  cargoTons: number;
  serviceCost: number;
  grossPayout: number;
  netIncome: number;
  isOwnFleet: boolean;
}

export interface TransactionRecord {
  id: string;
  shift: number;
  category: string;
  descriptionBn: string;
  descriptionEn: string;
  amount: number;
  balanceAfter: number;
}

export interface ShiftHistoryEntry {
  shift: number;
  label: string;
  cash: number;
  totalRevenue: number;
  totalUpkeep: number;
  netProfit: number;
  flightsHandled: number;
  airportsOwned: number;
  fleetCount: number;
}

export interface ShiftSummary {
  shift: number;
  flightsHandledThisShift: number;
  passengersServed: number;
  handlingIncome: number;
  fleetRouteIncome: number;
  facilityIncome: number;
  upkeepPaid: number;
  netShiftProfit: number;
  endingCash: number;
  justCompletedEmpire: boolean;
}

export interface AirportEconomicsSummary {
  cash: number;
  fleetValue: number;
  airportsCount: number;
  totalAirportsInWorld: number;
  threeStarAirportsCount: number;
  fleetCount: number;
  totalGates: number;
  passiveFleetIncomePerShift: number;
  facilityIncomePerShift: number;
  totalUpkeepPerShift: number;
  estimatedNetPerShift: number;
  totalFlightsHandledAllTime: number;
}

export interface GameState {
  gameId: string;
  seed: number;
  currentShift: number;
  cash: number;
  activeAirportId: string;

  airports: OwnedAirport[];
  aircraft: OwnedAircraft[];

  incomingFlights: IncomingFlightCard[];
  handledFlightIdsThisShift: string[];
  shiftHandlingProfit: number;
  shiftFlightsCount: number;
  shiftPassengersCount: number;

  transactions: TransactionRecord[];
  shiftHistory: ShiftHistoryEntry[];

  empireCompleted: boolean;
  continueSandbox: boolean;
}
