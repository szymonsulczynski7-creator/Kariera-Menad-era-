import { useState, type ChangeEvent } from 'react';
import {
  Check,
  Copy,
  Download,
  FileUp,
  LogOut,
  Plus,
  Save,
  ShieldCheck,
} from 'lucide-react';
import { formatSeason } from '../game/data';
import { getNation } from '../game/nations';
import type { CareerState } from '../game/types';
import {
  findNextAvailableSlotId,
  getActiveSlotId,
  getAllSaveSlots,
  importSaveFromJson,
  MAX_SLOTS,
  saveCareerState,
  exportSaveSlotAsJson,
} from '../game/saveManager';

interface CareerBackupPanelProps {
  state: CareerState;
  activeSlotId?: string;
  onImportCareer: (next: CareerState) => void;
  onError: (msg: string) => void;
  onQuitToMenu?: () => void;
}

export function CareerBackupPanel({
  state,
  activeSlotId,
  onImportCareer,
  onError,
  onQuitToMenu,
}: CareerBackupPanelProps) {
  const currentSlotId = activeSlotId || getActiveSlotId() || '1';
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  const triggerToast = (msg: string) => {
    setSuccessToast(msg);
    window.setTimeout(() => setSuccessToast(null), 3500);
  };

  const handleManualSave = () => {
    try {
      const ok = saveCareerState(currentSlotId, state);
      if (ok) {
        triggerToast(`Zapisano pomyślnie w slocie ${currentSlotId}!`);
      } else {
        onError('Błąd podczas zapisywania gry.');
      }
    } catch {
      onError('Nie udało się zapisać gry.');
    }
  };

  const handleSaveAsNewSlot = () => {
    try {
      const nextId = findNextAvailableSlotId();
      if (!nextId) {
        onError(
          `Osiągnięto limit ${MAX_SLOTS} slotów zapisu. Usuń stary zapis w Menu Głównym, aby utworzyć nowy.`
        );
        return;
      }

      const all = getAllSaveSlots();
      const currentMeta = all.find((m) => m.id === currentSlotId);
      const newLabel = `${currentMeta?.label || 'Kariera'} (Punkt kontrolny)`;

      const ok = saveCareerState(nextId, state, newLabel);
      if (ok) {
        triggerToast(
          `Utworzono dodatkowy punkt kontrolny w slocie ${nextId}: "${newLabel}"!`
        );
      } else {
        onError('Błąd podczas tworzenia nowego slotu zapisu.');
      }
    } catch {
      onError('Nie udało się utworzyć nowego slotu zapisu.');
    }
  };

  const handleExportJson = () => {
    try {
      exportSaveSlotAsJson(currentSlotId);
      triggerToast('Pobrano plik zapisu JSON.');
    } catch {
      onError('Nie udało się wyeksportować zapisu kariery do pliku JSON.');
    }
  };

  const handleImportFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = typeof reader.result === 'string' ? reader.result : '';
        const res = importSaveFromJson(text);
        if (res.success && res.state) {
          onImportCareer(res.state);
          triggerToast(`Pomyślnie wczytano karierę z pliku JSON!`);
        } else {
          onError(res.error || 'Nie udało się wczytać pliku JSON.');
        }
      } catch {
        onError('Nie udało się odczytać pliku JSON. Sprawdź, czy plik nie jest uszkodzony.');
      }
    };
    reader.onerror = () => {
      onError('Błąd odczytu pliku z pamięci urządzenia.');
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-3 pt-3 border-t border-white/10">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[#c7d1de] flex items-center gap-1.5">
          <ShieldCheck size={14} className="text-[#A3E635]" />
          Zarządzanie zapisem kariery
        </span>
        <span className="px-2 py-0.5 rounded-full bg-[#A3E635]/15 text-[#A3E635] text-[10.5px] font-bold">
          Aktywny Slot {currentSlotId}
        </span>
      </div>

      {/* Primary In-Game Save Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button
          type="button"
          onClick={handleManualSave}
          className="h-11 px-3.5 rounded-xl bg-[#A3E635] hover:bg-[#b8f052] text-[#0A0D12] text-xs font-bold flex items-center justify-center gap-2 shadow-md transition-colors"
        >
          <Save size={16} />
          <span>Zapisz grę</span>
        </button>

        <button
          type="button"
          onClick={handleSaveAsNewSlot}
          className="h-11 px-3.5 rounded-xl bg-[#131822] hover:bg-[#1b2434] border border-[#A3E635]/40 text-[#A3E635] text-xs font-bold flex items-center justify-center gap-2 shadow-md transition-colors"
        >
          <Plus size={16} />
          <span>Zapisz jako nowy slot</span>
        </button>
      </div>

      {/* JSON Backup & Exit Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <button
          type="button"
          onClick={handleExportJson}
          className="h-10 px-3 rounded-xl bg-white/6 hover:bg-white/12 border border-white/10 text-xs font-semibold text-[#f4f7f5] flex items-center justify-center gap-1.5 transition-colors"
        >
          <Download size={14} className="text-[#A3E635] shrink-0" />
          <span>Eksport JSON</span>
        </button>

        <label className="h-10 px-3 rounded-xl bg-white/6 hover:bg-white/12 border border-white/10 text-xs font-semibold text-[#f4f7f5] flex items-center justify-center gap-1.5 cursor-pointer transition-colors">
          <FileUp size={14} className="text-sky-400 shrink-0" />
          <span>Import JSON</span>
          <input
            type="file"
            accept=".json,application/json"
            onChange={handleImportFile}
            className="sr-only"
          />
        </label>

        {onQuitToMenu && (
          <button
            type="button"
            onClick={onQuitToMenu}
            className="h-10 px-3 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-xs font-semibold text-red-200 flex items-center justify-center gap-1.5 transition-colors"
          >
            <LogOut size={14} className="text-red-400 shrink-0" />
            <span>Menu Główne</span>
          </button>
        )}
      </div>

      {successToast && (
        <div className="rounded-xl bg-[#A3E635]/15 border border-[#A3E635]/50 px-3.5 py-2.5 text-xs text-[#A3E635] font-bold flex items-center gap-2 shadow-md animate-fadeIn">
          <Check size={15} className="shrink-0" />
          <span>{successToast}</span>
        </div>
      )}
    </div>
  );
}
