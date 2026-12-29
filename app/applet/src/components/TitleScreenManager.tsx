import { useEffect, useState } from 'react';
import type { CareerState } from '../game/types';
import { upgradeState, createNewGame } from '../game/engine';
import { createNationalCareer } from '../game/nations';
import { ClubSelect } from './ClubSelect';
import { DataPacksSheet } from './DataPacksSheet';
import { TitleMainHub, type SaveSlotMeta } from './TitleMainHub';

interface TitleScreenManagerProps {
  onStartGame: (state: CareerState, slotId: string) => void;
}

const LEGACY_STORAGE_KEY = 'kariera3';
const SLOT_PREFIX = 'kariera_slot_';
const ACTIVE_SLOT_KEY = 'kariera_active_slot';
const MANAGER_NAME_KEY = 'kariera_manager_name';

export function getSaveSlots(): SaveSlotMeta[] {
  const slots: SaveSlotMeta[] = [];
  try {
    // 1. Scan localStorage for kariera_slot_*
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(SLOT_PREFIX)) {
        const slotId = key.replace(SLOT_PREFIX, '');
        const raw = localStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw) as CareerState & { saveName?: string };
          slots.push({
            id: slotId,
            saveName: parsed.saveName || `Kariera ${parsed.club || 'Klub'}`,
            label: `Slot ${slotId}`,
            updatedAt: new Date().toLocaleDateString('pl-PL', { hour: '2-digit', minute: '2-digit' }),
            club: parsed.club || 'CHELSEA',
            crest: parsed.crest || null,
            season: parsed.season || 1,
            round: parsed.round || 0,
            mode: parsed.mode || 'club',
          });
        }
      }
    }

    // 2. Backward compatibility: if no slots found yet, check legacy kariera3
    if (slots.length === 0) {
      const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacyRaw) {
        const parsed = JSON.parse(legacyRaw) as CareerState;
        const slot1Id = '1';
        const meta: SaveSlotMeta = {
          id: slot1Id,
          saveName: `Kariera ${parsed.club || 'Klub'}`,
          label: 'Slot 1 (Zapis z poprzedniej wersji)',
          updatedAt: 'Ostatnio',
          club: parsed.club || 'CHELSEA',
          crest: parsed.crest || null,
          season: parsed.season || 1,
          round: parsed.round || 0,
          mode: parsed.mode || 'club',
        };
        localStorage.setItem(SLOT_PREFIX + slot1Id, legacyRaw);
        slots.push(meta);
      }
    }
  } catch {
    // ignore
  }
  return slots.sort((a, b) => Number(a.id) - Number(b.id));
}

export function saveCareerToSlot(slotId: string, state: CareerState, saveName?: string): void {
  try {
    const key = SLOT_PREFIX + slotId;
    const existingRaw = localStorage.getItem(key);
    let existingName = saveName;
    if (!existingName && existingRaw) {
      try {
        const parsed = JSON.parse(existingRaw) as { saveName?: string };
        existingName = parsed.saveName;
      } catch {
        // ignore
      }
    }
    const finalName = existingName || `Kariera ${state.club || 'Klub'}`;
    const payload = { ...state, saveName: finalName };
    localStorage.setItem(key, JSON.stringify(payload));
    localStorage.setItem(ACTIVE_SLOT_KEY, slotId);
  } catch {
    // ignore
  }
}

export function TitleScreenManager({ onStartGame }: TitleScreenManagerProps) {
  const [showClubSelect, setShowClubSelect] = useState(false);
  const [showDataPacks, setShowDataPacks] = useState(false);
  const [managerName, setManagerName] = useState<string>(() => {
    return localStorage.getItem(MANAGER_NAME_KEY) || 'Trener Pro';
  });

  const [slots, setSlots] = useState<SaveSlotMeta[]>(() => getSaveSlots());

  const handleUpdateManagerName = (name: string) => {
    setManagerName(name);
    localStorage.setItem(MANAGER_NAME_KEY, name);
  };

  const handleUpdateSaveName = (slotId: string, newName: string) => {
    try {
      const key = SLOT_PREFIX + slotId;
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw) as CareerState & { saveName?: string };
        parsed.saveName = newName;
        localStorage.setItem(key, JSON.stringify(parsed));
        setSlots(getSaveSlots());
      }
    } catch {
      // ignore
    }
  };

  const handleLoadSave = (id: string) => {
    try {
      const raw = localStorage.getItem(SLOT_PREFIX + id);
      if (!raw) return;
      const parsed = upgradeState(JSON.parse(raw) as CareerState);
      if (parsed) {
        localStorage.setItem(ACTIVE_SLOT_KEY, id);
        onStartGame(parsed, id);
      }
    } catch {
      // ignore
    }
  };

  const handleDeleteSave = (id: string) => {
    if (window.confirm('Czy na pewno chcesz trwale usunąć ten zapis kariery?')) {
      localStorage.removeItem(SLOT_PREFIX + id);
      const next = getSaveSlots();
      setSlots(next);
    }
  };

  const handleDuplicateSave = (id: string) => {
    try {
      const raw = localStorage.getItem(SLOT_PREFIX + id);
      if (!raw) return;
      const newId = String(Date.now().toString().slice(-4));
      const parsed = JSON.parse(raw) as CareerState & { saveName?: string };
      parsed.saveName = `${parsed.saveName || 'Kariera'} (Kopia)`;
      localStorage.setItem(SLOT_PREFIX + newId, JSON.stringify(parsed));
      setSlots(getSaveSlots());
    } catch {
      // ignore
    }
  };

  const handleExportSave = (id: string) => {
    const raw = localStorage.getItem(SLOT_PREFIX + id);
    if (!raw) return;
    const blob = new Blob([raw], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lawka_trenerska_slot_${id}_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportSave = (jsonString: string) => {
    try {
      const parsed = upgradeState(JSON.parse(jsonString) as CareerState);
      if (parsed) {
        const newId = String(Date.now().toString().slice(-4));
        const payload = { ...parsed, saveName: `Zaimportowana Kariera` };
        localStorage.setItem(SLOT_PREFIX + newId, JSON.stringify(payload));
        localStorage.setItem(ACTIVE_SLOT_KEY, newId);
        setSlots(getSaveSlots());
        onStartGame(parsed, newId);
      }
    } catch {
      alert('Nie udało się wczytać pliku zapisu JSON.');
    }
  };

  if (showClubSelect) {
    return (
      <>
        <ClubSelect
          onSelectClub={(clubId) => {
            const newState = createNewGame(clubId);
            const newId = String(Date.now().toString().slice(-4));
            saveCareerToSlot(newId, newState, `Kariera ${CLUBS[clubId]?.name || clubId}`);
            localStorage.setItem(ACTIVE_SLOT_KEY, newId);
            onStartGame(newState, newId);
          }}
          onSelectNation={(nationCode) => {
            const newState = createNationalCareer(nationCode);
            const newId = String(Date.now().toString().slice(-4));
            saveCareerToSlot(newId, newState, `Reprezentacja ${nationCode}`);
            localStorage.setItem(ACTIVE_SLOT_KEY, newId);
            onStartGame(newState, newId);
          }}
          onOpenDataPacks={() => setShowDataPacks(true)}
        />
        <DataPacksSheet
          open={showDataPacks}
          onClose={() => setShowDataPacks(false)}
        />
      </>
    );
  }

  const matchesPlayed = slots.reduce((acc, s) => acc + s.round, 0);
  let trophiesCount = 0;
  try {
    const activeId = localStorage.getItem(ACTIVE_SLOT_KEY) || slots[0]?.id || '1';
    const raw = localStorage.getItem(SLOT_PREFIX + activeId);
    if (raw) {
      const st = JSON.parse(raw) as CareerState;
      trophiesCount = (st.trophies || []).length;
    }
  } catch {
    // ignore
  }

  return (
    <>
      <TitleMainHub
        slots={slots}
        onLoadSave={handleLoadSave}
        onDeleteSave={handleDeleteSave}
        onDuplicateSave={handleDuplicateSave}
        onUpdateSaveName={handleUpdateSaveName}
        onNewGame={() => setShowClubSelect(true)}
        onOpenDataPacks={() => setShowDataPacks(true)}
        managerName={managerName}
        onUpdateManagerName={handleUpdateManagerName}
        careerStats={{
          matchesPlayed,
          trophiesCount,
          reputation: 840 + matchesPlayed * 12 + trophiesCount * 150,
        }}
        onExportSave={handleExportSave}
        onImportSave={handleImportSave}
      />
      <DataPacksSheet
        open={showDataPacks}
        onClose={() => setShowDataPacks(false)}
      />
    </>
  );
}
