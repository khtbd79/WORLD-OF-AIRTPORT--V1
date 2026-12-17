export type GameScreen =
  | 'MENU'
  | 'AIRPORT_SELECT'
  | 'HOW_TO_PLAY'
  | 'SETTINGS'
  | 'ABOUT'
  | 'PLAYING';

export type NavSection =
  | 'tower'
  | 'ground_ops'
  | 'airports'
  | 'fleet'
  | 'facilities'
  | 'reports';

export type LanguageCode = 'bn' | 'en';

export type AirportStarTier = 1 | 2 | 3; // 1 = আঞ্চলিক (Local), 2 = রিজিয়নাল (Regional), 3 = আন্তর্জাতিক (International)
export type AirlineContractTier = 1 | 2 | 3 | 4 | 5;
export type AircraftRole = 'passenger' | 'cargo' | 'vip';

export interface AirlineContractProgress {
  tier: AirlineContractTier;
  cycles: number; // 0..10
}

export type AircraftCategory = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';

export type GroundEquipmentId =
  | 'gpu'
  | 'fuel_truck'
  | 'baggage_loader'
  | 'pushback_tug';

export type FlightHandlingStatus =
  | 'waiting_landing'
  | 'runway_landing'
  | 'queued'
  | 'handling'
  | 'waiting_takeoff'
  | 'runway_takeoff'
  | 'done';

export interface AirportGate {
  id: string;
  number: number;
  category: AircraftCategory;
}

export interface GameSettings {
  soundEnabled: boolean;
  language: LanguageCode;
  autoShowShiftSummary: boolean;
}

export interface GroundEquipmentDef {
  id: GroundEquipmentId;
  nameBn: string;
  nameEn: string;
  shortBn: string;
  shortEn: string;
  buyCost: number;
  rentCost: number;
  shiftUpkeep: number;
  timeBonusPct: number;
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
  isFreeStarter: boolean;
  unlockPrice: number;
  tier2UpgradeCost: number;
  tier3UpgradeCost: number;
  baseFlightIncome: number;
  basePassiveShiftIncome: number;
  baseShiftUpkeep: number;
  runwaysCount: number;
  runwayLabels: string[];
  maxGates: number;
  accentColor: string;
}

export interface OwnedAirport {
  id: string;
  iata: string;
  starTier: AirportStarTier;
  gatesLevel: number;
  gates?: AirportGate[];
  permanentCrew: number;
  rentedCrew: number;
  ownedEquipment: GroundEquipmentId[];
  rentedEquipment: GroundEquipmentId[];
  equipmentCounts?: Partial<Record<GroundEquipmentId, number>>;
  facilitiesInstalled: string[];
  flightsHandledTotal: number;
  totalEarned: number;
  unlockedAtShift: number;
  xp?: number;
  reputation?: number; // 0..100
  contractProgress?: Record<string, AirlineContractProgress>;
}

export interface AircraftModel {
  id: string;
  code: string;
  nameBn: string;
  nameEn: string;
  role: AircraftRole;
  category: AircraftCategory;
  minAirportStar: AirportStarTier;
  purchasePrice: number;
  shiftFlightIncome: number;
  shiftUpkeep: number;
  flightsPerShift: number;
  passengersPerFlight: number;
  requiredCrew: number;
  handlingMinutes: number;
  requiredEquipment: GroundEquipmentId[];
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
  category: AircraftCategory;
  originIata: string;
  destinationIata: string;
  passengers: number;
  cargoTons: number;
  serviceCost: number;
  grossPayout: number;
  netIncome: number;
  isOwnFleet: boolean;
  requiredCrew: number;
  handlingMinutes: number;
  requiredEquipment: GroundEquipmentId[];
  handlingStatus: FlightHandlingStatus;
  assignedGateId?: string;
  assignedRunwayIndex?: number;
  runwayStartedAt?: number;
  runwayEndsAt?: number;
  usesDailyFreeCrew?: boolean;
  handlingStartedAt?: number;
  handlingEndsAt?: number;
  contractKey?: string;
  scheduledDepartureAt?: number;
  departedOnTime?: boolean;
  isUniqueArrival?: boolean;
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

  dailyFreeCrewCount?: number;
  dailyFreeCrewFlightId?: string | null;
  dailyFreeCrewResetAt?: number;

  airports: OwnedAirport[];
  aircraft: OwnedAircraft[];

  incomingFlights: IncomingFlightCard[];
  queuesByAirport: Record<string, IncomingFlightCard[]>;
  nextArrivalAtByAirport?: Record<string, number>;
  handledFlightIdsThisShift: string[];
  shiftHandlingProfit: number;
  shiftFlightsCount: number;
  shiftPassengersCount: number;

  transactions: TransactionRecord[];
  shiftHistory: ShiftHistoryEntry[];

  empireCompleted: boolean;
  continueSandbox: boolean;
}
