import offlineBatRaw from '../../CASHFLOW-Offline.bat?raw';
import { normalizeGameState } from '../engine/gameEngine';
import { GameSettings, GameState } from '../types/game';

const DB_NAME = 'woa_pure_offline_db';
const DB_VERSION = 1;
const STORE_NAME = 'game_saves';
const SAVE_KEY = 'active_save';
const SETTINGS_KEY = 'woa_pure_settings_v1';
const FALLBACK_SAVE_KEY = 'woa_pure_fallback_save';
const SAVE_CLEARED_KEY = 'woa_pure_save_cleared';

export const DEFAULT_SETTINGS: GameSettings = {
  soundEnabled: true,
  language: 'bn',
  autoShowShiftSummary: false,
};

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
}

let storageQueue: Promise<unknown> = Promise.resolve();

function enqueueStorage<T>(task: () => Promise<T>): Promise<T> {
  const next = storageQueue.then(task, task);
  storageQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

const isFileOrigin =
  typeof window !== 'undefined' && window.location.protocol === 'file:';

export function isValidGameState(obj: unknown): obj is GameState {
  if (!obj || typeof obj !== 'object') return false;
  const g = obj as Partial<GameState>;
  return (
    typeof g.gameId === 'string' &&
    typeof g.currentShift === 'number' &&
    typeof g.cash === 'number' &&
    typeof g.activeAirportId === 'string' &&
    Array.isArray(g.airports) &&
    Array.isArray(g.aircraft) &&
    Array.isArray(g.incomingFlights)
  );
}

export async function saveGameToIndexedDB(state: GameState): Promise<void> {
  try {
    localStorage.removeItem(SAVE_CLEARED_KEY);
  } catch {
    // ignore
  }
  return enqueueStorage(async () => {
    if (isFileOrigin) {
      try {
        localStorage.setItem(FALLBACK_SAVE_KEY, JSON.stringify(state));
      } catch {
        // ignore
      }
      return;
    }
    try {
      const db = await openDatabase();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        store.put(state, SAVE_KEY);
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error ?? new Error('Write error'));
        };
      });
    } catch {
      try {
        localStorage.setItem(FALLBACK_SAVE_KEY, JSON.stringify(state));
      } catch {
        // ignore
      }
    }
  });
}

export async function loadGameFromIndexedDB(): Promise<GameState | null> {
  return enqueueStorage(async () => {
    try {
      if (localStorage.getItem(SAVE_CLEARED_KEY) === '1') {
        localStorage.removeItem(FALLBACK_SAVE_KEY);
        return null;
      }
    } catch {
      // ignore
    }

    if (!isFileOrigin) {
      try {
        const db = await openDatabase();
        const result = await new Promise<GameState | null>((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, 'readonly');
          const store = tx.objectStore(STORE_NAME);
          const req = store.get(SAVE_KEY);
          req.onsuccess = () => {
            db.close();
            resolve((req.result as GameState) ?? null);
          };
          req.onerror = () => {
            db.close();
            reject(req.error ?? new Error('Read error'));
          };
        });
        if (result && isValidGameState(result)) {
          return normalizeGameState(result);
        }
      } catch {
        // fallback
      }
    }

    try {
      const fallback = localStorage.getItem(FALLBACK_SAVE_KEY);
      if (fallback) {
        const parsed = JSON.parse(fallback);
        if (isValidGameState(parsed)) return normalizeGameState(parsed);
      }
    } catch {
      // ignore
    }
    return null;
  });
}

export async function clearSavedGame(): Promise<void> {
  try {
    localStorage.setItem(SAVE_CLEARED_KEY, '1');
    localStorage.removeItem(FALLBACK_SAVE_KEY);
  } catch {
    // ignore
  }
  return enqueueStorage(async () => {
    if (!isFileOrigin) {
      try {
        const db = await openDatabase();
        await new Promise<void>((resolve) => {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          const store = tx.objectStore(STORE_NAME);
          store.delete(SAVE_KEY);
          store.clear();
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => {
            db.close();
            resolve();
          };
        });
      } catch {
        // ignore
      }
    }
  });
}

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function exportGameDataJson(state: GameState): void {
  const payload = {
    app: 'WorldOfAirports-Offline',
    exportedAt: new Date().toISOString(),
    gameState: state,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  triggerBlobDownload(blob, `woa-save-shift-${state.currentShift}.json`);
}

export function parseImportedGameJson(rawText: string): GameState | null {
  try {
    const parsed = JSON.parse(rawText);
    const candidate = parsed?.gameState ?? parsed;
    if (isValidGameState(candidate)) return normalizeGameState(candidate);
    return null;
  } catch {
    return null;
  }
}

async function bytesToBase64(bytes: Uint8Array): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? '');
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(reader.error ?? new Error('Base64 error'));
    reader.readAsDataURL(new Blob([bytes.slice().buffer]));
  });
}

function cloneStandaloneHtmlBytesFromDom(): Uint8Array {
  const clone = document.documentElement.cloneNode(true) as HTMLElement;
  const rootEl = clone.querySelector('#root');
  if (rootEl) rootEl.innerHTML = '';
  return new TextEncoder().encode(`<!doctype html>\n${clone.outerHTML}`);
}

async function loadStandaloneOfflineHtmlBytes(): Promise<Uint8Array> {
  if (typeof window !== 'undefined' && window.location.protocol === 'file:') {
    return cloneStandaloneHtmlBytesFromDom();
  }
  try {
    const resp = await fetch(`./CASHFLOW-Offline.html?t=${Date.now()}`, { cache: 'no-store' });
    if (resp.ok) return new Uint8Array(await resp.arrayBuffer());
    return cloneStandaloneHtmlBytesFromDom();
  } catch {
    return cloneStandaloneHtmlBytesFromDom();
  }
}

export async function exportOfflineBatLauncher(): Promise<void> {
  const htmlBytes = await loadStandaloneOfflineHtmlBytes();
  let marker = '###CASHFLOW_PAYLOAD_RAW###';
  let payloadBytes = htmlBytes;
  if (typeof CompressionStream !== 'undefined') {
    const cs = new CompressionStream('gzip');
    const compressedStream = new Blob([htmlBytes.slice().buffer]).stream().pipeThrough(cs);
    payloadBytes = new Uint8Array(await new Response(compressedStream).arrayBuffer());
    marker = '###CASHFLOW_PAYLOAD_GZIP###';
  }
  const base64Payload = await bytesToBase64(payloadBytes);
  const baseBat = offlineBatRaw.replace(/\r?\n/g, '\r\n').trimEnd();
  const fullBat = `${baseBat}\r\n\r\n${marker}\r\n${base64Payload}\r\n`;
  triggerBlobDownload(
    new Blob([fullBat], { type: 'application/octet-stream' }),
    'WorldOfAirports-Offline.bat'
  );
}

export async function downloadWebIntoAppZip(): Promise<void> {
  const filename = 'WorldOfAirports-WebIntoApp.zip';
  try {
    const resp = await fetch(`./${filename}?t=${Date.now()}`, { cache: 'no-store' });
    if (resp.ok) {
      const blob = await resp.blob();
      triggerBlobDownload(blob, filename);
      return;
    }
  } catch {
    // Fallback to direct anchor download below
  }
  const a = document.createElement('a');
  a.href = `./${filename}`;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
