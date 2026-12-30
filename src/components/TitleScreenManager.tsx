import { useEffect, useState } from 'react';
import { ClubSelect } from './ClubSelect';
import { DataPacksSheet } from './DataPacksSheet';
import { TitleMainHub } from './TitleMainHub';
import type { CareerState } from '../game/types';
import { createNewGame } from '../game/engine';
import { createNationalCareer } from '../game/nations';
import {
  MAX_SLOTS,
  MANAGER_NAME_KEY,
  deleteSaveSlot,
  duplicateSaveSlot,
  exportSaveSlotAsJson,
  findNextAvailableSlotId,
  getActiveSlotId,
  getAllSaveSlots,
  hydrateSaveManager,
  importSaveFromJson,
  loadCareerState,
  renameSaveSlot,
  saveCareerState,
  type SaveSlotMeta,
} from '../game/saveManager';

interface TitleScreenManagerProps {
  onStartGame: (state: CareerState, slotId?: string) => void;
}

export function TitleScreenManager({ onStartGame }: TitleScreenManagerProps) {
  const [showClubSelect, setShowClubSelect] = useState(false);
  const [showDataPacks, setShowDataPacks] = useState(false);
  const [managerName, setManagerName] = useState<string>(() => {
    return localStorage.getItem(MANAGER_NAME_KEY) || 'Trener Pro';
  });

  const [saves, setSaves] = useState<SaveSlotMeta[]>(() => {
    return getAllSaveSlots();
  });

  const activeSaveId = getActiveSlotId();

  useEffect(() => {
    let active = true;
    hydrateSaveManager().then((hydratedList) => {
      if (active) setSaves(hydratedList);
    });
    return () => {
      active = false;
    };
  }, []);

  const refreshSaves = () => {
    setSaves(getAllSaveSlots());
  };

  const handleUpdateManagerName = (name: string) => {
    setManagerName(name);
    try {
      localStorage.setItem(MANAGER_NAME_KEY, name);
    } catch {
      // Ignore storage quota errors
    }
  };

  const handleLoadSave = (id: string) => {
    const loaded = loadCareerState(id);
    if (loaded) {
      onStartGame(loaded, id);
    } else {
      alert('Nie udało się wczytać wybranego zapisu gry.');
    }
  };

  const handleDeleteSave = (id: string) => {
    const target = saves.find((s) => s.id === id);
    const label = target?.label || `Slot ${id}`;
    if (window.confirm(`Czy na pewno chcesz bezpowrotnie usunąć zapis "${label}"?`)) {
      deleteSaveSlot(id);
      refreshSaves();
    }
  };

  const handleDuplicateSave = (id: string) => {
    const res = duplicateSaveSlot(id);
    if (res.success) {
      refreshSaves();
    } else {
      alert(res.error || 'Nie udało się zduplikować zapisu.');
    }
  };

  const handleRenameSave = (id: string, newLabel: string) => {
    renameSaveSlot(id, newLabel);
    refreshSaves();
  };

  const handleExportSave = (id: string) => {
    exportSaveSlotAsJson(id);
  };

  const handleImportSave = (jsonString: string) => {
    const res = importSaveFromJson(jsonString);
    if (res.success && res.state && res.slotId) {
      refreshSaves();
      alert('Pomyślnie zaimportowano zapis kariery!');
      onStartGame(res.state, res.slotId);
    } else {
      alert(res.error || 'Błąd podczas importu pliku JSON.');
    }
  };

  const handleStartNewGameClick = () => {
    const nextSlot = findNextAvailableSlotId();
    if (!nextSlot && saves.length >= MAX_SLOTS) {
      alert(
        `Osiągnięto limit ${MAX_SLOTS} slotów zapisu. Usuń jeden z dotychczasowych zapisów, aby utworzyć nową karierę.`
      );
      return;
    }
    setShowClubSelect(true);
  };

  if (showClubSelect) {
    const targetSlotId = findNextAvailableSlotId() || '1';
    return (
      <>
        <ClubSelect
          onSelectClub={(clubId: string) => {
            const newState = createNewGame(clubId);
            saveCareerState(targetSlotId, newState);
            onStartGame(newState, targetSlotId);
          }}
          onSelectNation={(nationCode: string) => {
            const newState = createNationalCareer(nationCode);
            saveCareerState(targetSlotId, newState);
            onStartGame(newState, targetSlotId);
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

  const matchesPlayed = saves.reduce((acc, s) => acc + s.round, 0);
  const trophiesCount = saves.reduce((acc, s) => acc + (s.trophiesCount || 0), 0);

  return (
    <>
      <TitleMainHub
        saves={saves}
        activeSaveId={activeSaveId}
        onLoadSave={handleLoadSave}
        onDeleteSave={handleDeleteSave}
        onDuplicateSave={handleDuplicateSave}
        onRenameSave={handleRenameSave}
        onNewGame={handleStartNewGameClick}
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
