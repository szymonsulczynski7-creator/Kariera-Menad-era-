import { useEffect, useState } from 'react';
import { ClubSelect } from './ClubSelect';
import { DataPacksSheet } from './DataPacksSheet';
import { TitleMainHub } from './TitleMainHub';
import type { CareerState } from '../game/types';
import { upgradeState, createNewGame } from '../game/engine';
import { createNationalCareer } from '../game/nations';
import { CLUBS } from '../game/data';

interface TitleScreenManagerProps {
  onStartGame: (state: CareerState, slotId?: string) => void;
}

const STORAGE_KEY = 'kariera3';
const MANAGER_NAME_KEY = 'kariera_manager_name';

export function TitleScreenManager({ onStartGame }: TitleScreenManagerProps) {
  const [showClubSelect, setShowClubSelect] = useState(false);
  const [showDataPacks, setShowDataPacks] = useState(false);
  const [managerName, setManagerName] = useState<string>(() => {
    return localStorage.getItem(MANAGER_NAME_KEY) || 'Trener Pro';
  });

  const [saves, setSaves] = useState<
    Array<{
      id: string;
      label: string;
      updatedAt: string;
      club: string;
      crest: string | null;
      season: number;
      round: number;
    }>
  >(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as CareerState;
      return [
        {
          id: STORAGE_KEY,
          label: 'Ostatni zapis',
          updatedAt: new Date().toLocaleDateString('pl-PL', { hour: '2-digit', minute: '2-digit' }),
          club: parsed.club,
          crest: parsed.crest || null,
          season: parsed.season,
          round: parsed.round,
        },
      ];
    } catch {
      return [];
    }
  });

  const activeSaveId = STORAGE_KEY;

  const handleUpdateManagerName = (name: string) => {
    setManagerName(name);
    localStorage.setItem(MANAGER_NAME_KEY, name);
  };

  const handleLoadSave = (_id: string) => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = upgradeState(JSON.parse(raw) as CareerState);
      if (parsed) onStartGame(parsed);
    } catch {
      // ignore
    }
  };

  const handleDeleteSave = (_id: string) => {
    if (window.confirm('Czy na pewno chcesz usunąć ten zapis gry?')) {
      localStorage.removeItem(STORAGE_KEY);
      setSaves([]);
    }
  };

  const handleExportSave = (_id: string) => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const blob = new Blob([raw], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lawka_trenerska_zapis_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportSave = (jsonString: string) => {
    try {
      const parsed = upgradeState(JSON.parse(jsonString) as CareerState);
      if (parsed) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
        onStartGame(parsed);
      }
    } catch {
      alert('Nie udało się wczytać pliku zapisu JSON.');
    }
  };

  if (showClubSelect) {
    return (
      <>
        <ClubSelect
          onSelectClub={(clubId: string) => {
            const newState = createNewGame(clubId);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(newState));
            onStartGame(newState, STORAGE_KEY);
          }}
          onSelectNation={(nationCode: string) => {
            const newState = createNationalCareer(nationCode);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(newState));
            onStartGame(newState, STORAGE_KEY);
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
  // Compute total trophies from localStorage state if present
  let trophiesCount = 0;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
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
        saves={saves}
        activeSaveId={activeSaveId}
        onLoadSave={handleLoadSave}
        onDeleteSave={handleDeleteSave}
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
