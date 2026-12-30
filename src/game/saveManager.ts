import { CLUBS } from './data';
import { upgradeState } from './engine';
import type { CareerState, Player } from './types';

export interface SaveSlotMeta {
  id: string; // '1' .. '10'
  label: string; // e.g. "Kariera Chelsea"
  updatedAt: string; // e.g. "29.12.2026, 17:30"
  club: string;
  clubName: string;
  crest: string | null;
  season: number;
  round: number;
  budget: number;
  managerName?: string;
  isNational?: boolean;
  trophiesCount?: number;
}

export const MAX_SLOTS = 10;
export const SLOT_PREFIX = 'kariera_slot_';
export const SLOTS_META_KEY = 'kariera_save_slots_meta';
export const ACTIVE_SLOT_KEY = 'kariera_active_slot';
export const LEGACY_STORAGE_KEY = 'kariera3';
export const MANAGER_NAME_KEY = 'kariera_manager_name';

const IDB_NAME = 'kariera_saves_db';
const IDB_VERSION = 1;
const STORE_SLOTS = 'slots';
const STORE_META = 'meta';
const MAX_META_CREST_LEN = 16000;
const MAX_SOCIAL_FEED_SAVED = 30;
const MAX_HISTORY_SAVED = 40;

interface IdbSlotRecord {
  id: string;
  data: string;
  updatedAt: number;
}

interface IdBMetaRecord {
  id: string;
  meta: SaveSlotMeta;
}

const memorySlots = new Map<string, string>();
const memoryMeta = new Map<string, SaveSlotMeta>();
let memoryActiveSlotId: string | null = null;
let hydratePromise: Promise<SaveSlotMeta[]> | null = null;
let hasHydratedIdb = false;

function getNowFormatted(): string {
  try {
    return new Date().toLocaleDateString('pl-PL', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return new Date().toISOString().slice(0, 16).replace('T', ' ');
  }
}

function safeLocalGet(key: string): string | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeLocalRemove(key: string): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore storage removal errors
  }
}

function safeLocalSet(key: string, value: string): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    // Attempt to reclaim space from the deprecated legacy duplicate key only
    if (key !== LEGACY_STORAGE_KEY && safeLocalGet(LEGACY_STORAGE_KEY) !== null) {
      safeLocalRemove(LEGACY_STORAGE_KEY);
      try {
        localStorage.setItem(key, value);
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }
}

function openSavesDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_SLOTS)) {
          db.createObjectStore(STORE_SLOTS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_META)) {
          db.createObjectStore(STORE_META, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function readAllFromStore<T>(db: IDBDatabase, storeName: string): Promise<T[]> {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? (req.result as T[]) : []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

async function idbPutSlot(record: IdbSlotRecord, meta: SaveSlotMeta): Promise<boolean> {
  const db = await openSavesDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction([STORE_SLOTS, STORE_META], 'readwrite');
      tx.objectStore(STORE_SLOTS).put(record);
      tx.objectStore(STORE_META).put({ id: record.id, meta } satisfies IdBMetaRecord);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
      tx.onabort = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

async function idbPutMeta(meta: SaveSlotMeta): Promise<void> {
  const db = await openSavesDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_META, 'readwrite');
      tx.objectStore(STORE_META).put({ id: meta.id, meta } satisfies IdBMetaRecord);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

async function idbDeleteSlot(id: string): Promise<void> {
  const db = await openSavesDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction([STORE_SLOTS, STORE_META], 'readwrite');
      tx.objectStore(STORE_SLOTS).delete(id);
      tx.objectStore(STORE_META).delete(id);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

/**
 * Strips redundant/default zero fields from Player entries to dramatically shrink
 * save payload size without losing any gameplay information.
 */
function compactPlayer(p: Player): Partial<Player> & Pick<Player, 'id' | 'n' | 'p' | 'a' | 'o'> {
  const out: Record<string, unknown> = { ...p };
  if (out.inj === 0) delete out.inj;
  if (out.goals === 0) delete out.goals;
  if (out.assists === 0) delete out.assists;
  if (out.apps === 0) delete out.apps;
  if (out.cleanSheets === 0) delete out.cleanSheets;
  if (out.formMod === 0) delete out.formMod;
  if (out.benchStreak === 0) delete out.benchStreak;
  if (out.yellows === 0) delete out.yellows;
  if (out.susp === 0) delete out.susp;
  if (out.transferListed === false) delete out.transferListed;
  if (out.loanListed === false) delete out.loanListed;
  if (out.releaseClause === null || out.releaseClause === undefined) delete out.releaseClause;
  if (out.potential === undefined) delete out.potential;
  if (out.pot === undefined) delete out.pot;
  if (out.f === 100) delete out.f;
  return out as Partial<Player> & Pick<Player, 'id' | 'n' | 'p' | 'a' | 'o'>;
}

function inflatePlayer(p: Partial<Player> & Pick<Player, 'id' | 'n' | 'p' | 'a' | 'o'>): Player {
  return {
    ...p,
    f: typeof p.f === 'number' ? p.f : 100,
    inj: typeof p.inj === 'number' ? p.inj : 0,
    goals: typeof p.goals === 'number' ? p.goals : 0,
    assists: typeof p.assists === 'number' ? p.assists : 0,
    apps: typeof p.apps === 'number' ? p.apps : 0,
    formMod: typeof p.formMod === 'number' ? p.formMod : 0,
    releaseClause: p.releaseClause === undefined ? null : p.releaseClause,
  } as Player;
}

export function compactCareerStateForStorage(
  state: CareerState,
  saveName?: string
): Record<string, unknown> {
  const activeNatKey = state.intl?.nationCode ? `NAT:${state.intl.nationCode}` : null;
  const compactedSquads: Record<string, Array<Partial<Player> & Pick<Player, 'id' | 'n' | 'p' | 'a' | 'o'>>> = {};

  for (const [cid, list] of Object.entries(state.squads || {})) {
    // AI opponent national teams regenerate dynamically; keep only active user club & nation
    if (cid.startsWith('NAT:') && cid !== state.club && cid !== activeNatKey) {
      continue;
    }
    compactedSquads[cid] = (list || []).map(compactPlayer);
  }

  const out: Record<string, unknown> = {
    ...state,
    squads: compactedSquads,
    free: (state.free || []).map(compactPlayer),
    youth: (state.youth || []).map(compactPlayer),
    socialFeed: (state.socialFeed || []).slice(0, MAX_SOCIAL_FEED_SAVED),
    history: (state.history || []).slice(-MAX_HISTORY_SAVED),
  };

  if (saveName) {
    out.saveName = saveName;
  }

  return out;
}

function inflateCareerStateFromStorage(raw: CareerState): CareerState {
  const squads: Record<string, Player[]> = {};
  for (const [cid, list] of Object.entries(raw.squads || {})) {
    squads[cid] = (list || []).map((p) => inflatePlayer(p));
  }
  return {
    ...raw,
    squads,
    free: (raw.free || []).map((p) => inflatePlayer(p)),
    youth: (raw.youth || []).map((p) => inflatePlayer(p)),
  };
}

function buildMetaFromState(id: string, state: CareerState, customLabel?: string): SaveSlotMeta {
  const isNational = Boolean(state.intl && state.mode === 'national');
  const clubName = isNational
    ? state.intl?.nationCode || 'Reprezentacja'
    : CLUBS[state.club]?.name || state.club;
  const defaultLabel = `Kariera ${clubName}`;
  const label = customLabel?.trim() || (state as { saveName?: string }).saveName || defaultLabel;
  const managerName =
    (state as { managerName?: string }).managerName ||
    safeLocalGet(MANAGER_NAME_KEY) ||
    'Trener Pro';

  // Avoid duplicating large base64 data URLs inside the shared metadata index
  const rawCrest = isNational ? null : state.crest || null;
  const safeCrest = rawCrest && rawCrest.length <= MAX_META_CREST_LEN ? rawCrest : null;

  return {
    id,
    label,
    updatedAt: getNowFormatted(),
    club: state.club,
    clubName,
    crest: safeCrest,
    season: state.season || 1,
    round: state.round || 0,
    budget: state.budget || 0,
    managerName,
    isNational,
    trophiesCount: (state.trophies || []).length,
  };
}

function readRawSlotSync(slotId: string): string | null {
  const inMem = memorySlots.get(slotId);
  if (inMem) return inMem;

  const lsRaw = safeLocalGet(SLOT_PREFIX + slotId);
  if (lsRaw) {
    memorySlots.set(slotId, lsRaw);
    return lsRaw;
  }

  if (slotId === '1') {
    const legacyRaw = safeLocalGet(LEGACY_STORAGE_KEY);
    if (legacyRaw) {
      memorySlots.set('1', legacyRaw);
      return legacyRaw;
    }
  }

  return null;
}

function persistMetaIndex(list: SaveSlotMeta[]): void {
  const sorted = [...list].sort((a, b) => Number(a.id) - Number(b.id));
  // Strip any oversized base64 crest from the localStorage index to protect the 5MB quota
  const sanitized = sorted.map((m) =>
    m.crest && m.crest.length > MAX_META_CREST_LEN ? { ...m, crest: null } : m
  );
  safeLocalSet(SLOTS_META_KEY, JSON.stringify(sanitized));
}

function migrateLegacyIfNeeded(metaList: SaveSlotMeta[]): SaveSlotMeta[] {
  const legacyRaw = safeLocalGet(LEGACY_STORAGE_KEY);
  const slot1Raw = readRawSlotSync('1');

  if (legacyRaw && !slot1Raw) {
    try {
      const parsedLegacy = inflateCareerStateFromStorage(JSON.parse(legacyRaw) as CareerState);
      const slot1Meta = buildMetaFromState('1', parsedLegacy, 'Kariera główna (Slot 1)');
      const compactPayload = JSON.stringify(compactCareerStateForStorage(parsedLegacy, slot1Meta.label));

      memorySlots.set('1', compactPayload);
      memoryMeta.set('1', slot1Meta);

      // Persist asynchronously to IndexedDB
      void idbPutSlot({ id: '1', data: compactPayload, updatedAt: Date.now() }, slot1Meta).then(
        (ok) => {
          if (ok) safeLocalRemove(LEGACY_STORAGE_KEY);
        }
      );

      // Mirror to localStorage slot 1; if it succeeds, drop the redundant legacy duplicate immediately
      if (safeLocalSet(SLOT_PREFIX + '1', compactPayload)) {
        safeLocalRemove(LEGACY_STORAGE_KEY);
      }

      if (!metaList.some((m) => m.id === '1')) {
        metaList.unshift(slot1Meta);
      }
      persistMetaIndex(metaList);
    } catch {
      // Ignore corrupt legacy entry
    }
  } else if (legacyRaw && slot1Raw) {
    // Slot 1 is already safely present; clean up the redundant legacy copy to free ~50% quota
    safeLocalRemove(LEGACY_STORAGE_KEY);
  }

  return metaList;
}

/**
 * Hydrates all saved careers and metadata from IndexedDB into the in-memory cache.
 * Safe to call multiple times; runs once per session.
 */
export function hydrateSaveManager(): Promise<SaveSlotMeta[]> {
  if (hydratePromise) return hydratePromise;

  hydratePromise = (async () => {
    const idbSlotIds = new Set<string>();
    const db = await openSavesDb();
    if (db) {
      const [idbSlots, idbMetas] = await Promise.all([
        readAllFromStore<IdbSlotRecord>(db, STORE_SLOTS),
        readAllFromStore<IdBMetaRecord>(db, STORE_META),
      ]);
      db.close();

      for (const rec of idbSlots) {
        if (rec?.id && typeof rec.data === 'string') {
          idbSlotIds.add(rec.id);
          if (!memorySlots.has(rec.id)) {
            memorySlots.set(rec.id, rec.data);
          }
        }
      }
      for (const mRec of idbMetas) {
        if (mRec?.id && mRec.meta && !memoryMeta.has(mRec.id)) {
          memoryMeta.set(mRec.id, mRec.meta);
        }
      }
    }

    // Also pull any existing localStorage slots into IndexedDB if not already backed up there
    let lsMeta: SaveSlotMeta[] = [];
    const rawMeta = safeLocalGet(SLOTS_META_KEY);
    if (rawMeta) {
      try {
        const parsed = JSON.parse(rawMeta);
        if (Array.isArray(parsed)) lsMeta = parsed as SaveSlotMeta[];
      } catch {
        lsMeta = [];
      }
    }

    for (const m of lsMeta) {
      if (m?.id && !memoryMeta.has(m.id)) {
        memoryMeta.set(m.id, m);
      }
    }

    for (let i = 1; i <= MAX_SLOTS; i++) {
      const id = String(i);
      const raw = readRawSlotSync(id);
      if (raw && !memoryMeta.has(id)) {
        try {
          const parsed = inflateCareerStateFromStorage(JSON.parse(raw) as CareerState);
          const meta = buildMetaFromState(id, parsed);
          memoryMeta.set(id, meta);
          if (!idbSlotIds.has(id)) {
            void idbPutSlot({ id, data: raw, updatedAt: Date.now() }, meta);
          }
        } catch {
          // Ignore corrupt entry
        }
      } else if (raw && memoryMeta.has(id) && db && !idbSlotIds.has(id)) {
        // Ensure localStorage-only slots are mirrored into IndexedDB once
        const meta = memoryMeta.get(id)!;
        void idbPutSlot({ id, data: raw, updatedAt: Date.now() }, meta);
      }
    }

    hasHydratedIdb = true;
    return getAllSaveSlots();
  })();

  return hydratePromise;
}

/**
 * Returns metadata for all saved careers.
 * Preserves entries backed by IndexedDB even when localStorage is full.
 */
export function getAllSaveSlots(): SaveSlotMeta[] {
  const byId = new Map<string, SaveSlotMeta>();

  const rawMeta = safeLocalGet(SLOTS_META_KEY);
  if (rawMeta) {
    try {
      const parsed = JSON.parse(rawMeta);
      if (Array.isArray(parsed)) {
        for (const m of parsed as SaveSlotMeta[]) {
          if (m?.id) byId.set(m.id, m);
        }
      }
    } catch {
      // Ignore corrupt meta JSON
    }
  }

  for (const [id, m] of memoryMeta.entries()) {
    byId.set(id, m);
  }

  let metaList = Array.from(byId.values());
  metaList = migrateLegacyIfNeeded(metaList);

  if (metaList.length === 0) {
    for (let i = 1; i <= MAX_SLOTS; i++) {
      const id = String(i);
      const raw = readRawSlotSync(id);
      if (raw) {
        try {
          const parsed = inflateCareerStateFromStorage(JSON.parse(raw) as CareerState);
          const m = buildMetaFromState(id, parsed);
          memoryMeta.set(id, m);
          metaList.push(m);
        } catch {
          // Ignore corrupt entry
        }
      }
    }
    if (metaList.length > 0) {
      persistMetaIndex(metaList);
    }
  }

  // Only prune entries once IndexedDB has finished hydrating so we never wipe IDB-only slots
  if (hasHydratedIdb) {
    const validList = metaList.filter((m) => Boolean(readRawSlotSync(m.id)));
    if (validList.length !== metaList.length) {
      metaList = validList;
      for (const id of Array.from(memoryMeta.keys())) {
        if (!metaList.some((m) => m.id === id)) {
          memoryMeta.delete(id);
        }
      }
      persistMetaIndex(metaList);
    }
  }

  return metaList.sort((a, b) => Number(a.id) - Number(b.id));
}

export function getActiveSlotId(): string {
  if (memoryActiveSlotId) return memoryActiveSlotId;
  const fromLs = safeLocalGet(ACTIVE_SLOT_KEY);
  memoryActiveSlotId = fromLs || '1';
  return memoryActiveSlotId;
}

export function setActiveSlotId(id: string): void {
  memoryActiveSlotId = id;
  safeLocalSet(ACTIVE_SLOT_KEY, id);
}

export function loadCareerState(slotId: string): CareerState | null {
  try {
    const raw = readRawSlotSync(slotId);
    if (!raw) return null;
    const inflated = inflateCareerStateFromStorage(JSON.parse(raw) as CareerState);
    const parsed = upgradeState(inflated);
    if (parsed) {
      setActiveSlotId(slotId);
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveCareerState(
  slotId: string,
  state: CareerState,
  customLabel?: string
): boolean {
  try {
    const existingMeta = memoryMeta.get(slotId);
    const existingRaw = readRawSlotSync(slotId);
    let currentLabel = customLabel || existingMeta?.label;

    if (!currentLabel && existingRaw) {
      try {
        const parsed = JSON.parse(existingRaw) as { saveName?: string };
        if (parsed.saveName) currentLabel = parsed.saveName;
      } catch {
        // Ignore parse error
      }
    }

    const newMeta = buildMetaFromState(slotId, state, currentLabel);
    const payload = JSON.stringify(compactCareerStateForStorage(state, newMeta.label));

    setActiveSlotId(slotId);

    // Skip redundant duplicate write if payload and label are identical
    if (existingRaw === payload && existingMeta?.label === newMeta.label) {
      return true;
    }

    memorySlots.set(slotId, payload);
    memoryMeta.set(slotId, newMeta);

    // Primary durable storage: IndexedDB (large quota even on Safari / iOS)
    const idbPromise = idbPutSlot({ id: slotId, data: payload, updatedAt: Date.now() }, newMeta);

    // Best-effort compact mirror in localStorage (no legacy duplicate write to 'kariera3')
    const savedToLocal = safeLocalSet(SLOT_PREFIX + slotId, payload);
    if (slotId === '1' && savedToLocal) {
      safeLocalRemove(LEGACY_STORAGE_KEY);
    }

    // Update metadata list in memory & best-effort localStorage
    const all = getAllSaveSlots();
    const idx = all.findIndex((m) => m.id === slotId);
    if (idx >= 0) {
      all[idx] = newMeta;
    } else {
      all.push(newMeta);
    }
    persistMetaIndex(all);

    // If localStorage is unavailable/full, we rely on IndexedDB + memory cache
    if (!savedToLocal) {
      void idbPromise;
    }

    return true;
  } catch {
    return false;
  }
}

export function findNextAvailableSlotId(): string | null {
  const all = getAllSaveSlots();
  const usedIds = new Set(all.map((m) => m.id));
  for (let i = 1; i <= MAX_SLOTS; i++) {
    const id = String(i);
    if (!usedIds.has(id)) return id;
  }
  return null;
}

export function duplicateSaveSlot(
  sourceSlotId: string
): { success: boolean; newSlotId?: string; error?: string } {
  const nextId = findNextAvailableSlotId();
  if (!nextId) {
    return {
      success: false,
      error: `Osiągnięto limit ${MAX_SLOTS} zapisów kariery. Usuń stary zapis, aby utworzyć nowy.`,
    };
  }

  const state = loadCareerState(sourceSlotId);
  if (!state) {
    return { success: false, error: 'Nie udało się odczytać zapisu źródłowego.' };
  }

  const all = getAllSaveSlots();
  const sourceMeta = all.find((m) => m.id === sourceSlotId);
  const copyLabel = `${sourceMeta?.label || 'Kariera'} (Kopia)`;

  const ok = saveCareerState(nextId, state, copyLabel);
  if (ok) {
    return { success: true, newSlotId: nextId };
  }
  return { success: false, error: 'Błąd podczas tworzenia kopii zapasowej.' };
}

export function deleteSaveSlot(
  slotId: string
): { success: boolean; nextActiveSlotId?: string } {
  try {
    memorySlots.delete(slotId);
    memoryMeta.delete(slotId);
    safeLocalRemove(SLOT_PREFIX + slotId);
    if (slotId === '1') {
      safeLocalRemove(LEGACY_STORAGE_KEY);
    }
    void idbDeleteSlot(slotId);

    const all = getAllSaveSlots().filter((m) => m.id !== slotId);
    persistMetaIndex(all);

    const currentActive = getActiveSlotId();
    let nextActive: string | undefined = undefined;
    if (currentActive === slotId) {
      nextActive = all[0]?.id || '1';
      setActiveSlotId(nextActive);
    }

    return { success: true, nextActiveSlotId: nextActive };
  } catch {
    return { success: false };
  }
}

export function renameSaveSlot(slotId: string, newLabel: string): boolean {
  const trimmed = newLabel.trim();
  if (!trimmed) return false;
  try {
    const all = getAllSaveSlots();
    const item = all.find((m) => m.id === slotId);
    if (item) {
      const updated = { ...item, label: trimmed };
      memoryMeta.set(slotId, updated);
      const nextAll = all.map((m) => (m.id === slotId ? updated : m));
      persistMetaIndex(nextAll);
      void idbPutMeta(updated);
    }

    const raw = readRawSlotSync(slotId);
    if (raw) {
      const parsed = JSON.parse(raw);
      parsed.saveName = trimmed;
      const updatedPayload = JSON.stringify(parsed);
      memorySlots.set(slotId, updatedPayload);
      const meta = memoryMeta.get(slotId);
      if (meta) {
        void idbPutSlot({ id: slotId, data: updatedPayload, updatedAt: Date.now() }, meta);
      }
      safeLocalSet(SLOT_PREFIX + slotId, updatedPayload);
      if (slotId === '1') {
        safeLocalRemove(LEGACY_STORAGE_KEY);
      }
    }
    return true;
  } catch {
    return false;
  }
}

export function exportSaveSlotAsJson(slotId: string): void {
  const raw = readRawSlotSync(slotId);
  if (!raw) return;

  try {
    const inflated = inflateCareerStateFromStorage(JSON.parse(raw) as CareerState);
    const fullJson = JSON.stringify(inflated);
    const all = getAllSaveSlots();
    const meta = all.find((m) => m.id === slotId);
    const safeName = (meta?.label || inflated.club || 'kariera')
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '_');

    const blob = new Blob([fullJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lawka_trenerska_${safeName}_s${inflated.season || 1}_k${inflated.round || 0}.json`;
    a.click();
    URL.revokeObjectURL(url);
  } catch {
    // Ignore export error
  }
}

export function importSaveFromJson(
  jsonString: string
): { success: boolean; slotId?: string; state?: CareerState; error?: string } {
  try {
    const rawParsed = inflateCareerStateFromStorage(JSON.parse(jsonString) as CareerState);
    const upgraded = upgradeState(rawParsed);
    if (!upgraded || !upgraded.club) {
      return { success: false, error: 'Nieprawidłowy plik zapisu gry (brak danych klubu).' };
    }

    const targetSlotId = findNextAvailableSlotId() || getActiveSlotId() || '1';
    const label =
      (rawParsed as { saveName?: string }).saveName ||
      `Importowana Kariera ${CLUBS[upgraded.club]?.name || upgraded.club}`;

    const saved = saveCareerState(targetSlotId, upgraded, label);
    if (saved) {
      return { success: true, slotId: targetSlotId, state: upgraded };
    }
    return { success: false, error: 'Błąd podczas zapisywania zaimportowanego stanu.' };
  } catch {
    return { success: false, error: 'Niepoprawny format pliku JSON.' };
  }
}
