import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { sound } from './audio/sound';
import { scrollPageToTop } from './utils/scroll';
import { AirportsView } from './components/game/AirportsView';
import { DashboardView } from './components/game/DashboardView';
import { FacilitiesView } from './components/game/FacilitiesView';
import { FleetView } from './components/game/FleetView';
import { GameShell } from './components/game/GameShell';
import { GroundOpsView } from './components/game/GroundOpsView';
import { ReportsView } from './components/game/ReportsView';
import { TurnSummaryModal } from './components/game/TurnSummaryModal';
import { VictoryModal } from './components/game/VictoryModal';
import { AboutScreen } from './components/screens/AboutScreen';
import { AirportSelectScreen } from './components/screens/AirportSelectScreen';
import { HowToPlayScreen } from './components/screens/HowToPlayScreen';
import { MainMenuScreen } from './components/screens/MainMenuScreen';
import { SettingsScreen } from './components/screens/SettingsScreen';
import { getT } from './data/i18n';
import { computeAirportEconomics } from './engine/finance';
import {
  advanceShift,
  buildAirportFacility,
  buyAircraft,
  buyGroundEquipment,
  buyWorldAirport,
  continueSandbox,
  createNewGame,
  EngineResult,
  expandAirportGates,
  hirePermanentCrew,
  landFlight,
  reassignAircraft,
  sellAircraft,
  startFlightHandling,
  switchActiveAirport,
  takeoffFlight,
  tickFlightHandling,
  upgradeAircraft,
  upgradeAirportStar,
  upgradeGateCategory,
} from './engine/gameEngine';
import {
  clearSavedGame,
  DEFAULT_SETTINGS,
  loadGameFromIndexedDB,
  loadSettings,
  saveGameToIndexedDB,
  saveSettings,
} from './storage/db';
import {
  GameScreen,
  GameSettings,
  GameState,
  GroundEquipmentId,
  LanguageCode,
  NavSection,
  ShiftSummary,
} from './types/game';

const SESSION_NAV_KEY = 'woa_session_nav_v1';
const VALID_SCREENS: GameScreen[] = [
  'MENU',
  'AIRPORT_SELECT',
  'HOW_TO_PLAY',
  'SETTINGS',
  'ABOUT',
  'PLAYING',
];
const VALID_TABS: NavSection[] = [
  'tower',
  'ground_ops',
  'airports',
  'fleet',
  'facilities',
  'reports',
];

function loadSessionNav(): {
  screen: GameScreen;
  returnScreen: GameScreen;
  activeTab: NavSection;
} {
  try {
    const raw = window.sessionStorage.getItem(SESSION_NAV_KEY);
    if (!raw) return { screen: 'MENU', returnScreen: 'MENU', activeTab: 'tower' };
    const parsed = JSON.parse(raw) as Partial<{
      screen: GameScreen;
      returnScreen: GameScreen;
      activeTab: NavSection;
    }>;
    return {
      screen: VALID_SCREENS.includes(parsed.screen as GameScreen)
        ? (parsed.screen as GameScreen)
        : 'MENU',
      returnScreen: VALID_SCREENS.includes(parsed.returnScreen as GameScreen)
        ? (parsed.returnScreen as GameScreen)
        : 'MENU',
      activeTab: VALID_TABS.includes(parsed.activeTab as NavSection)
        ? (parsed.activeTab as NavSection)
        : 'tower',
    };
  } catch {
    return { screen: 'MENU', returnScreen: 'MENU', activeTab: 'tower' };
  }
}

export function App() {
  const initialSessionRef = useRef(loadSessionNav());
  const [screen, setScreen] = useState<GameScreen>(initialSessionRef.current.screen);
  const [returnScreen, setReturnScreen] = useState<GameScreen>(
    initialSessionRef.current.returnScreen
  );
  const [activeTab, setActiveTab] = useState<NavSection>(
    initialSessionRef.current.activeTab
  );

  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [savedGame, setSavedGame] = useState<GameState | null>(null);
  const [game, setGame] = useState<GameState | null>(null);
  const [isHydratingSave, setIsHydratingSave] = useState(true);
  const gameRef = useRef<GameState | null>(null);

  const [shiftSummary, setShiftSummary] = useState<ShiftSummary | null>(null);
  const [toast, setToast] = useState<{
    text: string;
    tone: 'success' | 'error' | 'info';
  } | null>(null);
  const toastTimer = useRef<number | null>(null);

  const lang = settings.language;
  const t = getT(lang);

  useEffect(() => {
    gameRef.current = game;
  }, [game]);

  useEffect(() => {
    sound.setEnabled(settings.soundEnabled);
  }, [settings.soundEnabled]);

  useEffect(() => {
    document.title = t.pageTitle;
    document.documentElement.lang = lang;
  }, [t.pageTitle, lang]);

  useLayoutEffect(() => {
    scrollPageToTop();
  }, [screen, activeTab]);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(
        SESSION_NAV_KEY,
        JSON.stringify({ screen, returnScreen, activeTab })
      );
    } catch {
      // ignore
    }
  }, [screen, returnScreen, activeTab]);

  useEffect(() => {
    let active = true;
    loadGameFromIndexedDB()
      .then((loaded) => {
        if (!active) return;
        if (loaded) {
          setSavedGame(loaded);
          if (
            initialSessionRef.current.screen === 'PLAYING' ||
            initialSessionRef.current.returnScreen === 'PLAYING'
          ) {
            setGame((prev) => prev ?? loaded);
          }
        } else if (initialSessionRef.current.screen === 'PLAYING') {
          setScreen('MENU');
        }
      })
      .catch(() => {
        if (active && initialSessionRef.current.screen === 'PLAYING') {
          setScreen('MENU');
        }
      })
      .finally(() => {
        if (active) setIsHydratingSave(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!game) return;
    setSavedGame(game);
    saveGameToIndexedDB(game).catch(() => {});
  }, [game]);

  const showToast = useCallback(
    (text: string, tone: 'success' | 'error' | 'info' = 'info') => {
      if (!text) return;
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
      setToast({ text, tone });
      toastTimer.current = window.setTimeout(() => setToast(null), 3600);
    },
    []
  );

  // Live timer ticker for all active ground-handling and runway movements across all airports
  useEffect(() => {
    if (!game) return;
    const allQueues = Object.values(game.queuesByAirport ?? {});
    const hasRunway = allQueues.some((q) =>
      q.some(
        (f) =>
          f.handlingStatus === 'runway_landing' ||
          f.handlingStatus === 'runway_takeoff'
      )
    );
    const hasHandling = allQueues.some((q) =>
      q.some((f) => f.handlingStatus === 'handling')
    );
    if (!hasHandling && !hasRunway) return;

    const id = window.setInterval(() => {
      const current = gameRef.current;
      if (!current) return;
      const result = tickFlightHandling(current, Date.now());
      if (!result) return;
      gameRef.current = result.state;
      setGame(result.state);
      if (result.autoStartedFlights.length > 0) {
        sound.click();
        const codes = result.autoStartedFlights.map((f) => f.aircraftCode).join(', ');
        showToast(
          lang === 'bn'
            ? `${codes} স্ট্যান্ডে পার্ক হয়ে হ্যান্ডলিং শুরু হয়েছে!`
            : `${codes} parked at stand — handling started!`,
          'success'
        );
      }
      if (result.landedFlights.length > 0) {
        sound.click();
        const codes = result.landedFlights.map((f) => f.aircraftCode).join(', ');
        showToast(
          lang === 'bn'
            ? `${codes} স্ট্যান্ডে পার্ক হয়েছে — হ্যান্ডলিং শুরু করুন`
            : `${codes} parked at stand — ready for handling`,
          'info'
        );
      }
      if (result.completedFlights.length > 0) {
        sound.click();
        const codes = result.completedFlights.map((f) => f.aircraftCode).join(', ');
        showToast(
          lang === 'bn'
            ? `${codes} হ্যান্ডলিং সম্পন্ন — টেক অফের জন্য প্রস্তুত!`
            : `${codes} handling complete — ready for takeoff!`,
          'info'
        );
      }
      if (result.departedEvents.length > 0) {
        const ev = result.departedEvents[0];
        const upgraded = result.departedEvents.find((d) => d.upgradedToStar);
        if (upgraded) {
          sound.victory();
          showToast(
            lang === 'bn'
              ? `⭐ এয়ারপোর্ট ${upgraded.upgradedToStar}-স্টারে উন্নীত হয়েছে (Level ${upgraded.newLevel})! +${ev.earnedXp} XP`
              : `⭐ Airport upgraded to ${upgraded.upgradedToStar}-Star (Level ${upgraded.newLevel})! +${ev.earnedXp} XP`,
            'success'
          );
        } else {
          sound.cashIn();
          const totalPay = result.departedFlights.reduce((s, f) => s + f.grossPayout, 0);
          const totalXp = result.departedEvents.reduce((s, d) => s + d.earnedXp, 0);
          const codes = result.departedFlights.map((f) => f.aircraftCode).join(', ');
          if (!ev.onTime) {
            showToast(
              lang === 'bn'
                ? `${codes} বিলম্বিত টেক অফ! +$${totalPay.toLocaleString()} (বিলম্বের কারণে XP পাওয়া যায়নি)`
                : `${codes} delayed takeoff! +$${totalPay.toLocaleString()} (no XP earned)`,
              'info'
            );
          } else if (ev.completedTier) {
            showToast(
              lang === 'bn'
                ? `🎉 ${codes} টায়ার-${ev.completedTierNum} (১০/১০) সম্পন্ন! +$${totalPay.toLocaleString()} · +${totalXp} XP`
                : `🎉 ${codes} Tier-${ev.completedTierNum} (10/10) complete! +$${totalPay.toLocaleString()} · +${totalXp} XP`,
              'success'
            );
          } else {
            showToast(
              lang === 'bn'
                ? `${codes} সময়মতো টেক অফ! +$${totalPay.toLocaleString()} · +${totalXp} XP (T${ev.newTier}: ${ev.newCycles}/10)`
                : `${codes} on-time takeoff! +$${totalPay.toLocaleString()} · +${totalXp} XP (T${ev.newTier}: ${ev.newCycles}/10)`,
              'success'
            );
          }
        }
      } else if (result.uniqueArrivals.length > 0) {
        sound.click();
        const uCodes = result.uniqueArrivals.map((u) => u.aircraftCode).join(', ');
        showToast(
          lang === 'bn'
            ? `★ রেপুটেশন ভালো থাকায় ইউনিক এরাইভাল এসেছে: ${uCodes}`
            : `★ High reputation triggered a Unique Arrival: ${uCodes}`,
          'success'
        );
      }
    }, hasRunway ? 120 : 300);

    return () => window.clearInterval(id);
  }, [game, lang, showToast]);

  const updateSettings = (next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
    sound.setEnabled(next.soundEnabled);
  };

  const handleChangeLanguage = (nextLang: LanguageCode) => {
    sound.click();
    updateSettings({ ...settings, language: nextLang });
  };

  const applyResult = (
    res: EngineResult,
    onSuccess?: (next: GameState) => void
  ) => {
    const msg = lang === 'bn' ? res.messageBn : res.messageEn;
    if (!res.ok) {
      sound.warning();
      showToast(msg, 'error');
      return;
    }
    setGame(res.state);
    if (msg) showToast(msg, 'success');
    if (onSuccess) onSuccess(res.state);
  };

  const handleStartWithStarter = (starterId: string) => {
    sound.nextMonth();
    const fresh = createNewGame(starterId);
    setGame(fresh);
    setSavedGame(fresh);
    setActiveTab('tower');
    setShiftSummary(null);
    setScreen('PLAYING');
  };

  const handleContinueSaved = () => {
    if (!savedGame) return;
    sound.click();
    setGame(savedGame);
    setActiveTab('tower');
    setScreen('PLAYING');
  };

  const handleLandFlight = (flightId: string, preferredGateId?: string) => {
    if (!game) return;
    applyResult(landFlight(game, flightId, preferredGateId, Date.now()), () =>
      sound.click()
    );
  };

  const handleDispatchFlight = (flightId: string) => {
    if (!game) return;
    applyResult(startFlightHandling(game, flightId, Date.now()), () => sound.click());
  };

  const handleTakeoffFlight = (flightId: string) => {
    if (!game) return;
    applyResult(takeoffFlight(game, flightId, Date.now()), () => sound.click());
  };

  const handleHireCrew = (airportId: string) => {
    if (!game) return;
    applyResult(hirePermanentCrew(game, airportId), () => sound.cashIn());
  };

  const handleBuyEquipment = (airportId: string, eqId: GroundEquipmentId) => {
    if (!game) return;
    applyResult(buyGroundEquipment(game, airportId, eqId), () => sound.cashIn());
  };

  const handleNextShift = () => {
    if (!game) return;
    const res = advanceShift(game);
    applyResult(res, (nextState) => {
      sound.nextMonth();
      if (res.shiftSummary) {
        if (res.shiftSummary.justCompletedEmpire) {
          sound.victory();
        } else if (settings.autoShowShiftSummary) {
          setShiftSummary(res.shiftSummary);
        }
      }
      if (nextState.empireCompleted && !nextState.continueSandbox) {
        sound.victory();
      }
    });
  };

  const handleSwitchAirport = (airportId: string) => {
    if (!game) return;
    applyResult(switchActiveAirport(game, airportId), () => sound.click());
  };

  const handleUpgradeAirportStar = (airportId: string) => {
    if (!game) return;
    applyResult(upgradeAirportStar(game, airportId), () => sound.victory());
  };

  const handleExpandGates = (airportId: string, targetGateNumber?: number) => {
    if (!game) return;
    applyResult(expandAirportGates(game, airportId, targetGateNumber), () =>
      sound.cashIn()
    );
  };

  const handleUpgradeGateCategory = (airportId: string, gateId: string) => {
    if (!game) return;
    applyResult(upgradeGateCategory(game, airportId, gateId), () => sound.cashIn());
  };

  const handleBuyAirport = (airportId: string) => {
    if (!game) return;
    applyResult(buyWorldAirport(game, airportId), () => {
      sound.victory();
      setActiveTab('tower');
    });
  };

  const handleBuyAircraft = (modelId: string, targetAirportId?: string) => {
    if (!game) return;
    applyResult(buyAircraft(game, modelId, targetAirportId), () => sound.cashIn());
  };

  const handleReassignAircraft = (planeId: string, airportId: string) => {
    if (!game) return;
    applyResult(reassignAircraft(game, planeId, airportId), () => sound.click());
  };

  const handleUpgradeAircraft = (planeId: string) => {
    if (!game) return;
    applyResult(upgradeAircraft(game, planeId), () => sound.cashIn());
  };

  const handleSellAircraft = (planeId: string) => {
    if (!game) return;
    applyResult(sellAircraft(game, planeId), () => sound.cashIn());
  };

  const handleBuildFacility = (airportId: string, facilityId: string) => {
    if (!game) return;
    applyResult(buildAirportFacility(game, airportId, facilityId), () =>
      sound.cashIn()
    );
  };

  const handleResetAll = async () => {
    await clearSavedGame();
    setGame(null);
    setSavedGame(null);
    setShiftSummary(null);
    setScreen('MENU');
    showToast(
      lang === 'bn' ? 'সংরক্ষিত খেলা মুছে ফেলা হয়েছে।' : 'Saved game cleared.',
      'info'
    );
  };

  const handleImportSave = (imported: GameState) => {
    setGame(imported);
    setSavedGame(imported);
    saveGameToIndexedDB(imported).catch(() => {});
    setActiveTab('tower');
    setScreen('PLAYING');
    showToast(
      lang === 'bn' ? 'অফলাইন সেভ ইমপোর্ট সম্পন্ন!' : 'Offline save imported!',
      'success'
    );
  };

  if (screen === 'MENU') {
    return (
      <MainMenuScreen
        savedGame={savedGame}
        settings={settings}
        onContinue={handleContinueSaved}
        onStartNew={() => {
          sound.click();
          setScreen('AIRPORT_SELECT');
        }}
        onHowToPlay={() => {
          sound.click();
          setReturnScreen('MENU');
          setScreen('HOW_TO_PLAY');
        }}
        onSettings={() => {
          sound.click();
          setReturnScreen('MENU');
          setScreen('SETTINGS');
        }}
        onAbout={() => {
          sound.click();
          setReturnScreen('MENU');
          setScreen('ABOUT');
        }}
        onChangeLanguage={handleChangeLanguage}
      />
    );
  }

  if (screen === 'AIRPORT_SELECT') {
    return (
      <AirportSelectScreen
        language={lang}
        onBack={() => {
          sound.click();
          setScreen('MENU');
        }}
        onStartWithStarter={handleStartWithStarter}
      />
    );
  }

  if (screen === 'HOW_TO_PLAY') {
    return (
      <HowToPlayScreen
        language={lang}
        onBack={() => {
          sound.click();
          setScreen(returnScreen);
        }}
      />
    );
  }

  if (screen === 'ABOUT') {
    return (
      <AboutScreen
        language={lang}
        onBack={() => {
          sound.click();
          setScreen(returnScreen);
        }}
      />
    );
  }

  if (screen === 'SETTINGS') {
    return (
      <SettingsScreen
        settings={settings ?? DEFAULT_SETTINGS}
        activeGame={game ?? savedGame}
        onUpdateSettings={updateSettings}
        onImportGame={handleImportSave}
        onResetGame={handleResetAll}
        onBack={() => {
          sound.click();
          setScreen(returnScreen);
        }}
      />
    );
  }

  if (!game) {
    if (isHydratingSave && screen === 'PLAYING') {
      return <div className="min-h-screen bg-[#151B24]" />;
    }
    return (
      <AirportSelectScreen
        language={lang}
        onBack={() => setScreen('MENU')}
        onStartWithStarter={handleStartWithStarter}
      />
    );
  }

  const economics = computeAirportEconomics(game);

  return (
    <>
      <GameShell
        game={game}
        language={lang}
        activeTab={activeTab}
        toast={toast}
        onSelectTab={(tab) => {
          sound.click();
          setActiveTab(tab);
          scrollPageToTop();
        }}
        onOpenSettings={() => {
          sound.click();
          setReturnScreen('PLAYING');
          setScreen('SETTINGS');
        }}
        onBackToMenu={() => {
          sound.click();
          setScreen('MENU');
        }}
      >
        {activeTab === 'tower' && (
          <DashboardView
            game={game}
            language={lang}
            onLandFlight={handleLandFlight}
            onDispatchFlight={handleDispatchFlight}
            onTakeoffFlight={handleTakeoffFlight}
            onNextShift={handleNextShift}
            onSwitchAirport={handleSwitchAirport}
            onUpgradeAirportStar={handleUpgradeAirportStar}
            onExpandGates={handleExpandGates}
            onUpgradeGateCategory={handleUpgradeGateCategory}
            onNavigate={(tab) => {
              setActiveTab(tab);
              scrollPageToTop();
            }}
          />
        )}

        {activeTab === 'ground_ops' && (
          <GroundOpsView
            game={game}
            language={lang}
            onHireCrew={handleHireCrew}
            onBuyEquipment={handleBuyEquipment}
            onSwitchAirport={handleSwitchAirport}
          />
        )}

        {activeTab === 'airports' && (
          <AirportsView
            game={game}
            language={lang}
            onSwitchAirport={handleSwitchAirport}
            onUpgradeAirportStar={handleUpgradeAirportStar}
            onExpandGates={handleExpandGates}
            onBuyAirport={handleBuyAirport}
          />
        )}

        {activeTab === 'fleet' && (
          <FleetView
            game={game}
            language={lang}
            onBuyAircraft={handleBuyAircraft}
            onReassignAircraft={handleReassignAircraft}
            onUpgradeAircraft={handleUpgradeAircraft}
            onSellAircraft={handleSellAircraft}
          />
        )}

        {activeTab === 'facilities' && (
          <FacilitiesView
            game={game}
            language={lang}
            onBuildFacility={handleBuildFacility}
          />
        )}

        {activeTab === 'reports' && <ReportsView game={game} language={lang} />}
      </GameShell>

      {shiftSummary && (
        <TurnSummaryModal
          summary={shiftSummary}
          language={lang}
          onClose={() => {
            sound.click();
            setShiftSummary(null);
          }}
        />
      )}

      {game.empireCompleted && !game.continueSandbox && (
        <VictoryModal
          economics={economics}
          language={lang}
          onContinueSandbox={() => {
            sound.click();
            setGame(continueSandbox(game));
          }}
          onNewGame={() => {
            sound.click();
            setScreen('AIRPORT_SELECT');
          }}
        />
      )}
    </>
  );
}

export default App;
