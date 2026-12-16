import React, { useCallback, useEffect, useRef, useState } from 'react';
import { sound } from './audio/sound';
import { AirportsView } from './components/game/AirportsView';
import { DashboardView } from './components/game/DashboardView';
import { FacilitiesView } from './components/game/FacilitiesView';
import { FleetView } from './components/game/FleetView';
import { GameShell } from './components/game/GameShell';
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
  buyWorldAirport,
  continueSandbox,
  createNewGame,
  EngineResult,
  expandAirportGates,
  reassignAircraft,
  sellAircraft,
  serviceAllFlights,
  serviceFlight,
  switchActiveAirport,
  upgradeAircraft,
  upgradeAirportStar,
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
  LanguageCode,
  NavSection,
  ShiftSummary,
} from './types/game';

export function App() {
  const [screen, setScreen] = useState<GameScreen>('MENU');
  const [returnScreen, setReturnScreen] = useState<GameScreen>('MENU');
  const [activeTab, setActiveTab] = useState<NavSection>('tower');

  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [savedGame, setSavedGame] = useState<GameState | null>(null);
  const [game, setGame] = useState<GameState | null>(null);

  const [shiftSummary, setShiftSummary] = useState<ShiftSummary | null>(null);
  const [toast, setToast] = useState<{
    text: string;
    tone: 'success' | 'error' | 'info';
  } | null>(null);
  const toastTimer = useRef<number | null>(null);

  const lang = settings.language;
  const t = getT(lang);

  useEffect(() => {
    sound.setEnabled(settings.soundEnabled);
  }, [settings.soundEnabled]);

  useEffect(() => {
    document.title = t.pageTitle;
    document.documentElement.lang = lang;
  }, [t.pageTitle, lang]);

  useEffect(() => {
    let active = true;
    loadGameFromIndexedDB()
      .then((loaded) => {
        if (active && loaded) {
          setSavedGame(loaded);
        }
      })
      .catch(() => {});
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

  const handleServiceFlight = (flightId: string) => {
    if (!game) return;
    applyResult(serviceFlight(game, flightId), () => sound.cashIn());
  };

  const handleServiceAllFlights = () => {
    if (!game) return;
    applyResult(serviceAllFlights(game), () => sound.cashIn());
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

  const handleExpandGates = (airportId: string) => {
    if (!game) return;
    applyResult(expandAirportGates(game, airportId), () => sound.click());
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
        }}
        onNextShift={handleNextShift}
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
            onServiceFlight={handleServiceFlight}
            onServiceAllFlights={handleServiceAllFlights}
            onNextShift={handleNextShift}
            onSwitchAirport={handleSwitchAirport}
            onUpgradeAirportStar={handleUpgradeAirportStar}
            onExpandGates={handleExpandGates}
            onNavigate={setActiveTab}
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
