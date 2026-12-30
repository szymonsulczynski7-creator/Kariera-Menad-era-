import { CLUBS } from './data';
import { upgradeState } from './engine';
import type { CareerState } from './types';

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

function buildMetaFromState(id: string, state: CareerState, customLabel?: string): SaveSlotMeta {
  const isNational = Boolean(state.intl && state.mode === 'national');
  const clubName = isNational
    ? (state.intl?.nationCode || 'Reprezentacja')
    : (CLUBS[state.club]?.name || state.club);
  const defaultLabel = `Kariera ${clubName}`;
  const label = customLabel?.trim() || (state as { saveName?: string }).saveName || defaultLabel;
  const managerName =
    (state as { managerName?: string }).managerName ||
    localStorage.getItem(MANAGER_NAME_KEY) ||
    'Trener Pro';

  return {
    id,
    label,
    updatedAt: getNowFormatted(),
    club: state.club,
    clubName,
    crest: isNational ? null : state.crest || null,
    season: state.season || 1,
    round: state.round || 0,
    budget: state.budget || 0,
    managerName,
    isNational,
    trophiesCount: (state.trophies || []).length,
  };
}

/**
 * Ensures backward compatibility:
 * If `kariera3` exists and slot 1 is not in metadata, migrate it to Slot 1.
 */
export function getAllSaveSlots(): SaveSlotMeta[] {
  if (typeof localStorage === 'undefined') return [];

  let metaList: SaveSlotMeta[] = [];
  try {
    const rawMeta = localStorage.getItem(SLOTS_META_KEY);
    if (rawMeta) {
      metaList = JSON.parse(rawMeta);
    }
  } catch {
    metaList = [];
  }

  // Backward compatibility check for legacy 'kariera3'
  const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
  const slot1Raw = localStorage.getItem(SLOT_PREFIX + '1');

  if (legacyRaw && !slot1Raw) {
    try {
      const parsedLegacy = JSON.parse(legacyRaw) as CareerState;
      const slot1Meta = buildMetaFromState('1', parsedLegacy, 'Kariera główna (Slot 1)');
      localStorage.setItem(SLOT_PREFIX + '1', legacyRaw);
      if (!metaList.some((m) => m.id === '1')) {
        metaList.unshift(slot1Meta);
        localStorage.setItem(SLOTS_META_KEY, JSON.stringify(metaList));
      }
    } catch {
      // ignore parse error
    }
  } else if (metaList.length === 0) {
    // Check if any slot keys exist in localStorage without metadata
    for (let i = 1; i <= MAX_SLOTS; i++) {
      const id = String(i);
      const raw = localStorage.getItem(SLOT_PREFIX + id);
      if (raw) {
        try {
          const parsed = JSON.parse(raw) as CareerState;
          metaList.push(buildMetaFromState(id, parsed));
        } catch {
          // ignore
        }
      }
    }
    if (metaList.length > 0) {
      localStorage.setItem(SLOTS_META_KEY, JSON.stringify(metaList));
    }
  }

  // Ensure each meta corresponds to an existing slot in localStorage
  const validList = metaList.filter((m) => {
    return Boolean(localStorage.getItem(SLOT_PREFIX + m.id));
  });

  if (validList.length !== metaList.length) {
    localStorage.setItem(SLOTS_META_KEY, JSON.stringify(validList));
  }

  return validList;
}

export function getActiveSlotId(): string {
  if (typeof localStorage === 'undefined') return '1';
  return localStorage.getItem(ACTIVE_SLOT_KEY) || '1';
}

export function setActiveSlotId(id: string): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(ACTIVE_SLOT_KEY, id);
}

export function loadCareerState(slotId: string): CareerState | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw =
      localStorage.getItem(SLOT_PREFIX + slotId) ||
      (slotId === '1' ? localStorage.getItem(LEGACY_STORAGE_KEY) : null);
    if (!raw) return null;
    const parsed = upgradeState(JSON.parse(raw) as CareerState);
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
  if (typeof localStorage === 'undefined') return false;
  try {
    const existingRaw = localStorage.getItem(SLOT_PREFIX + slotId);
    let currentLabel = customLabel;
    if (!currentLabel && existingRaw) {
      try {
        const parsed = JSON.parse(existingRaw) as { saveName?: string };
        if (parsed.saveName) currentLabel = parsed.saveName;
      } catch {
        // ignore
      }
    }

    const newMeta = buildMetaFromState(slotId, state, currentLabel);
    const payload = JSON.stringify({ ...state, saveName: newMeta.label });

    localStorage.setItem(SLOT_PREFIX + slotId, payload);
    setActiveSlotId(slotId);

    // Keep legacy key updated if slot 1 for safety
    if (slotId === '1') {
      localStorage.setItem(LEGACY_STORAGE_KEY, payload);
    }

    // Update metadata list
    const all = getAllSaveSlots();
    const idx = all.findIndex((m) => m.id === slotId);
    if (idx >= 0) {
      all[idx] = newMeta;
    } else {
      all.push(newMeta);
    }
    localStorage.setItem(SLOTS_META_KEY, JSON.stringify(all));
    return true;
  } catch (err) {
    console.error('Failed to save career slot', err);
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
  if (typeof localStorage === 'undefined') return { success: false };
  try {
    localStorage.removeItem(SLOT_PREFIX + slotId);
    if (slotId === '1') {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    }

    const all = getAllSaveSlots().filter((m) => m.id !== slotId);
    localStorage.setItem(SLOTS_META_KEY, JSON.stringify(all));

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
  if (typeof localStorage === 'undefined' || !newLabel.trim()) return false;
  try {
    const trimmed = newLabel.trim();
    const all = getAllSaveSlots();
    const item = all.find((m) => m.id === slotId);
    if (item) {
      item.label = trimmed;
      localStorage.setItem(SLOTS_META_KEY, JSON.stringify(all));
    }

    const raw = localStorage.getItem(SLOT_PREFIX + slotId);
    if (raw) {
      const parsed = JSON.parse(raw);
      parsed.saveName = trimmed;
      localStorage.setItem(SLOT_PREFIX + slotId, JSON.stringify(parsed));
      if (slotId === '1') {
        localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(parsed));
      }
    }
    return true;
  } catch {
    return false;
  }
}

export function exportSaveSlotAsJson(slotId: string): void {
  const raw =
    localStorage.getItem(SLOT_PREFIX + slotId) ||
    (slotId === '1' ? localStorage.getItem(LEGACY_STORAGE_KEY) : null);
  if (!raw) return;

  try {
    const parsed = JSON.parse(raw) as CareerState;
    const all = getAllSaveSlots();
    const meta = all.find((m) => m.id === slotId);
    const safeName = (meta?.label || parsed.club || 'kariera')
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '_');

    const blob = new Blob([raw], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lawka_trenerska_${safeName}_s${parsed.season || 1}_k${parsed.round || 0}.json`;
    a.click();
    URL.revokeObjectURL(url);
  } catch (err) {
    console.error('Export save failed', err);
  }
}

export function importSaveFromJson(
  jsonString: string
): { success: boolean; slotId?: string; state?: CareerState; error?: string } {
  try {
    const rawParsed = JSON.parse(jsonString) as CareerState;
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
