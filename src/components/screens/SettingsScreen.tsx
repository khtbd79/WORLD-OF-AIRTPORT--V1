import React, { useRef, useState } from 'react';
import { ArrowLeft, Download, RotateCcw, Upload } from 'lucide-react';
import { getT } from '../../data/i18n';
import {
  exportGameDataJson,
  exportOfflineBatLauncher,
  parseImportedGameJson,
} from '../../storage/db';
import { GameSettings, GameState, LanguageCode } from '../../types/game';
import { ConfirmDialog } from '../common/ConfirmDialog';

interface SettingsScreenProps {
  settings: GameSettings;
  activeGame: GameState | null;
  onUpdateSettings: (next: GameSettings) => void;
  onImportGame: (imported: GameState) => void;
  onResetGame: () => void;
  onBack: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  settings,
  activeGame,
  onUpdateSettings,
  onImportGame,
  onResetGame,
  onBack,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lang = settings.language;
  const t = getT(lang);

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseImportedGameJson(text);
    if (parsed) {
      onImportGame(parsed);
      setStatusMsg(lang === 'bn' ? 'সেভ ফাইল সফলভাবে লোড হয়েছে!' : 'Save restored!');
    } else {
      setStatusMsg(lang === 'bn' ? 'সঠিক সেভ ফাইল নয়।' : 'Invalid save file.');
    }
    e.target.value = '';
  };

  return (
    <div className="min-h-screen bg-[#191C24] text-white px-4 py-6 sm:px-8">
      <div className="mx-auto max-w-2xl space-y-6">
        <header className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 transition-colors"
            aria-label={t.settings.back}
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="font-display text-2xl sm:text-3xl font-bold">{t.settings.title}</h1>
        </header>

        <section className="rounded-3xl bg-[#F6E7D7] p-5 sm:p-6 text-[#26201C] space-y-5 shadow-xl">
          <div className="flex items-center justify-between gap-4">
            <span className="font-semibold">{t.settings.language}</span>
            <div className="flex items-center gap-1 rounded-xl bg-[#E4D3C0] p-1">
              {(['bn', 'en'] as LanguageCode[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, language: code })}
                  className={`rounded-lg px-3.5 py-1.5 text-sm font-bold transition-colors ${
                    lang === code ? 'bg-[#F7CA44] text-[#26201C]' : 'text-[#5E544C]'
                  }`}
                >
                  {code === 'bn' ? 'বাংলা' : 'English'}
                </button>
              ))}
            </div>
          </div>

          <div className="h-px bg-[#26201C]/15" />

          {(
            [
              ['soundEnabled', lang === 'bn' ? 'সাউন্ড ইফেক্ট' : 'Sound Effects'],
              ['autoShowShiftSummary', t.settings.autoSummary],
            ] as const
          ).map(([key, label]) => (
            <div key={key} className="flex items-center justify-between gap-4">
              <span className="font-medium">{label}</span>
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({
                    ...settings,
                    [key]: !settings[key],
                  })
                }
                className={`relative h-8 w-14 rounded-full transition-colors ${
                  settings[key] ? 'bg-[#169C5E]' : 'bg-[#C7BCB0]'
                }`}
              >
                <span
                  className={`absolute top-1 left-1 h-6 w-6 rounded-full bg-white shadow transition-transform ${
                    settings[key] ? 'translate-x-6' : ''
                  }`}
                />
              </button>
            </div>
          ))}
        </section>

        <section className="rounded-3xl bg-[#F6E7D7] p-5 sm:p-6 text-[#26201C] space-y-3 shadow-xl">
          <div className="grid sm:grid-cols-2 gap-3">
            <button
              type="button"
              disabled={!activeGame}
              onClick={() => activeGame && exportGameDataJson(activeGame)}
              className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#1E2129] text-white px-4 py-2.5 text-sm font-bold hover:bg-[#2B303C] disabled:opacity-40"
            >
              <Download className="h-4 w-4" />
              {t.settings.exportSave}
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#EFE0CF] border border-[#26201C]/15 text-[#26201C] px-4 py-2.5 text-sm font-bold hover:bg-[#E5D3BE]"
            >
              <Upload className="h-4 w-4" />
              {t.settings.importSave}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImport}
              className="hidden"
            />
          </div>

          <button
            type="button"
            onClick={() => exportOfflineBatLauncher()}
            className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#F7CA44] hover:bg-[#EBBF36] text-[#26201C] px-4 py-2 text-sm font-bold"
          >
            <Download className="h-4 w-4" />
            Offline Launcher (.BAT)
          </button>

          {activeGame && (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="w-full min-h-[48px] mt-2 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#FEE2E2] hover:bg-[#FECACA] text-[#991B1B] px-4 py-2.5 text-sm font-bold"
            >
              <RotateCcw className="h-4 w-4" />
              {t.settings.resetGame}
            </button>
          )}

          {statusMsg && (
            <div className="text-center text-sm font-bold text-[#169C5E] pt-1">{statusMsg}</div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={confirmReset}
        title={t.settings.resetGame}
        description={
          lang === 'bn'
            ? 'আপনি কি নিশ্চিত যে চলমান খেলাটি মুছে নতুন করে শুরু করতে চান?'
            : 'Delete your active airport progress and start fresh?'
        }
        confirmLabel={t.settings.resetGame}
        cancelLabel={t.settings.back}
        tone="danger"
        onConfirm={() => {
          setConfirmReset(false);
          onResetGame();
        }}
        onCancel={() => setConfirmReset(false)}
      />
    </div>
  );
};
