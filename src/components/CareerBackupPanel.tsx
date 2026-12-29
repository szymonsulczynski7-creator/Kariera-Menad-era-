import { useState, type ChangeEvent } from 'react';
import { Check, Download, FileUp, ShieldCheck } from 'lucide-react';
import { CLUBS, formatSeason } from '../game/data';
import { upgradeState } from '../game/engine';
import { getNation } from '../game/nations';
import type { CareerState } from '../game/types';

interface CareerBackupPanelProps {
  state: CareerState;
  onImportCareer: (next: CareerState) => void;
  onError: (msg: string) => void;
}

function isValidCareerBackup(data: unknown): data is CareerState {
  if (!data || typeof data !== 'object') return false;
  const obj = data as Record<string, unknown>;
  if (typeof obj.club !== 'string' || !obj.club) return false;
  if (typeof obj.season !== 'number' || typeof obj.round !== 'number') return false;
  if (!Array.isArray(obj.xi)) return false;
  if (!obj.squads || typeof obj.squads !== 'object') return false;
  const sq = (obj.squads as Record<string, unknown>)[obj.club];
  if (!Array.isArray(sq) || sq.length === 0) return false;
  if (!obj.table || typeof obj.table !== 'object') return false;
  return true;
}

export function CareerBackupPanel({
  state,
  onImportCareer,
  onError,
}: CareerBackupPanelProps) {
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<{
    state: CareerState;
    label: string;
  } | null>(null);

  const handleExportJson = () => {
    try {
      const serialized = localStorage.getItem('kariera3') || JSON.stringify(state);
      const parsed = JSON.parse(serialized) as CareerState;
      const pretty = JSON.stringify(parsed, null, 2);
      const blob = new Blob([pretty], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);

      const baseName =
        state.mode === 'national' && state.intl
          ? getNation(state.intl.nationCode).name
          : CLUBS[state.club]?.name || state.club;
      const safeSlug = baseName
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      const seasonTag = formatSeason(state.season).replace('/', '-');
      const fileName = `kariera3-${safeSlug || 'zapis'}-s${seasonTag}.json`;

      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);

      setStatusMsg(`Wyeksportowano kopię zapisu (${fileName}).`);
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
        const parsed: unknown = JSON.parse(text);
        if (!isValidCareerBackup(parsed)) {
          onError('Wybrany plik nie jest prawidłowym zapisem kariery (kariera3 JSON).');
          return;
        }
        const upgraded = upgradeState(parsed);
        if (!upgraded) {
          onError('Nie udało się odczytać stanu kariery z tego pliku JSON.');
          return;
        }
        const label =
          upgraded.mode === 'national' && upgraded.intl
            ? `${getNation(upgraded.intl.nationCode).flag} ${getNation(upgraded.intl.nationCode).name} · Sezon ${formatSeason(upgraded.season)}`
            : `${CLUBS[upgraded.club]?.name || upgraded.club} · Sezon ${formatSeason(upgraded.season)}`;

        setPendingImport({ state: upgraded, label });
        setStatusMsg(null);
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
    <div className="space-y-2.5 pt-3 border-t border-white/10">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[#c7d1de] flex items-center gap-1.5">
          <ShieldCheck size={14} className="text-[#A3E635]" />
          Ustawienia zapisu (kariera3)
        </span>
        <span className="text-[11px] text-[#7b8799]">Plik JSON</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button
          type="button"
          onClick={handleExportJson}
          className="h-11 px-3 rounded-xl bg-white/6 hover:bg-white/12 border border-white/10 text-xs font-semibold text-[#f4f7f5] flex items-center justify-center gap-2 transition-colors"
        >
          <Download size={14} className="text-[#A3E635] shrink-0" />
          Eksportuj karierę (JSON)
        </button>

        <label className="h-11 px-3 rounded-xl bg-white/6 hover:bg-white/12 border border-white/10 text-xs font-semibold text-[#f4f7f5] flex items-center justify-center gap-2 cursor-pointer transition-colors">
          <FileUp size={14} className="text-sky-400 shrink-0" />
          <span>Importuj karierę (JSON)</span>
          <input
            type="file"
            accept=".json,application/json"
            onChange={handleImportFile}
            className="sr-only"
          />
        </label>
      </div>

      {pendingImport && (
        <div className="rounded-xl bg-[#1a2230] border border-[#A3E635]/50 p-3 space-y-2">
          <p className="text-xs text-[#f4f7f5] leading-snug">
            Wykryto zapis: <b className="text-[#A3E635]">{pendingImport.label}</b>. Nadpisać bieżącą karierę?
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                onImportCareer(pendingImport.state);
                setStatusMsg(`Przywrócono karierę: ${pendingImport.label}`);
                setPendingImport(null);
              }}
              className="flex-1 h-10 rounded-lg bg-[#A3E635] hover:bg-[#b8f052] text-[#0A0D12] text-xs font-bold"
            >
              Potwierdź import
            </button>
            <button
              type="button"
              onClick={() => setPendingImport(null)}
              className="h-10 px-3 rounded-lg bg-white/10 hover:bg-white/15 text-[#d5dde8] text-xs font-medium"
            >
              Anuluj
            </button>
          </div>
        </div>
      )}

      {statusMsg && (
        <p className="text-[11px] text-[#A3E635] flex items-center gap-1.5 leading-snug">
          <Check size={12} className="shrink-0" />
          <span>{statusMsg}</span>
        </p>
      )}
    </div>
  );
}
