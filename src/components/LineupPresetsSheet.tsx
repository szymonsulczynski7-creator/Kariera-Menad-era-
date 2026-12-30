import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  MAX_LINEUP_PRESETS,
  QUICK_LINEUP_NAMES,
  applyLineupPreset,
  createLineupPreset,
  getLineupPresetSummary,
  overwriteLineupPreset,
} from '../game/lineupPresets';
import type { CareerState, SavedLineupPreset } from '../game/types';
import { BottomSheet } from './BottomSheet';

interface LineupPresetsSheetProps {
  open: boolean;
  state: CareerState;
  onChange: (next: CareerState) => void;
  onClose: () => void;
}

export function LineupPresetsSheet({
  open,
  state,
  onChange,
  onClose,
}: LineupPresetsSheetProps) {
  const presets = state.lineupPresets || [];
  const squad = state.squads[state.club] || [];
  const isIntl = state.mode === 'national';

  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 2200);
  };

  const canAddMore = presets.length < MAX_LINEUP_PRESETS;

  const handleSaveNew = () => {
    if (!canAddMore) return;
    const label = newName.trim() || `Skład ${presets.length + 1}`;
    const preset = createLineupPreset(label, state);
    onChange({
      ...state,
      lineupPresets: [...presets, preset],
    });
    setNewName('');
    flash(`Zapisano „${preset.name}"`);
  };

  const handleApply = (preset: SavedLineupPreset) => {
    const next = applyLineupPreset(state, preset);
    onChange(next);
    flash(`Wczytano „${preset.name}"`);
    onClose();
  };

  const handleOverwrite = (preset: SavedLineupPreset) => {
    const updated = overwriteLineupPreset(preset, state);
    onChange({
      ...state,
      lineupPresets: presets.map((p) => (p.id === preset.id ? updated : p)),
    });
    flash(`Nadpisano „${preset.name}"`);
  };

  const handleDelete = (preset: SavedLineupPreset) => {
    onChange({
      ...state,
      lineupPresets: presets.filter((p) => p.id !== preset.id),
    });
    if (editingId === preset.id) setEditingId(null);
    flash(`Usunięto „${preset.name}"`);
  };

  const handleRenameCommit = (id: string) => {
    const cleaned = editValue.trim().slice(0, 28);
    if (!cleaned) {
      setEditingId(null);
      return;
    }
    onChange({
      ...state,
      lineupPresets: presets.map((p) => (p.id === id ? { ...p, name: cleaned } : p)),
    });
    setEditingId(null);
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Zapisane składy"
      subtitle={`Przygotowane jedenastki i taktyki (${presets.length}/${MAX_LINEUP_PRESETS})`}
      ariaLabel="Zapisane składy"
      maxWidthClass="sm:max-w-xl"
    >
      <div className="space-y-4">
        {notice && (
          <div className="rounded-xl bg-[#10B981]/15 border border-[#10B981]/45 px-3 py-2 text-xs font-semibold text-[#6ee7b7]">
            {notice}
          </div>
        )}

        {/* Save current active lineup */}
        <section className="rounded-2xl bg-[#131822] border border-white/10 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#f4f7f5]">
              Zapisz obecny skład ({state.form} · {state.style})
            </span>
            <span className="text-[11px] font-semibold text-[#8f9db2] tabular-nums">
              {presets.length}/{MAX_LINEUP_PRESETS}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              maxLength={28}
              value={newName}
              disabled={!canAddMore}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSaveNew();
              }}
              placeholder={canAddMore ? 'Np. Rotacja, Na silnych...' : 'Osiągnięto limit 8 składów'}
              className="flex-1 h-10 px-3 rounded-xl bg-[#0A0D12] border border-white/15 text-sm text-[#f4f7f5] placeholder:text-[#6f7e95] focus:outline-none focus:border-[#A3E635] disabled:opacity-50"
            />
            <button
              type="button"
              disabled={!canAddMore}
              onClick={handleSaveNew}
              className="h-10 px-3.5 rounded-xl bg-[#A3E635] hover:bg-[#b8f052] disabled:opacity-40 text-[#0A0D12] font-bold text-xs inline-flex items-center gap-1.5 shrink-0 transition-colors"
            >
              <Plus size={15} strokeWidth={2.6} />
              Zapisz
            </button>
          </div>

          {canAddMore && (
            <div className="flex flex-wrap gap-1.5">
              {QUICK_LINEUP_NAMES.map((label) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => setNewName(label)}
                  className="px-2 py-1 rounded-lg bg-white/6 hover:bg-white/12 border border-white/10 text-[11px] font-semibold text-[#c6d0df] transition-colors"
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </section>

        {/* List of prepared presets */}
        {presets.length === 0 ? (
          <div className="rounded-2xl bg-[#131822]/60 border border-dashed border-white/15 px-4 py-8 text-center space-y-1">
            <div className="text-sm font-semibold text-[#d7e0ec]">
              Brak zapisanych składów
            </div>
            <p className="text-xs text-[#8f9db2]">
              Zapisz kilka wariantów (np. Podstawowy, Rotacja, Na silnych), aby przełączać się jednym kliknięciem także przed meczem.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {presets.map((preset) => {
              const summary = getLineupPresetSummary(preset, squad, isIntl);
              const isEditing = editingId === preset.id;

              return (
                <div
                  key={preset.id}
                  className="rounded-2xl bg-[#131822] border border-white/12 p-3.5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      {isEditing ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            autoFocus
                            maxLength={28}
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleRenameCommit(preset.id);
                              if (e.key === 'Escape') setEditingId(null);
                            }}
                            className="flex-1 h-8 px-2.5 rounded-lg bg-[#0A0D12] border border-[#A3E635] text-sm font-semibold text-[#f4f7f5] focus:outline-none"
                          />
                          <button
                            type="button"
                            aria-label="Zatwierdź nazwę"
                            onClick={() => handleRenameCommit(preset.id)}
                            className="w-8 h-8 rounded-lg bg-[#A3E635] text-[#0A0D12] grid place-items-center shrink-0"
                          >
                            <Check size={15} strokeWidth={2.6} />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-display text-lg text-[#f4f7f5] truncate leading-tight">
                            {preset.name}
                          </span>
                          <button
                            type="button"
                            aria-label={`Zmień nazwę ${preset.name}`}
                            onClick={() => {
                              setEditingId(preset.id);
                              setEditValue(preset.name);
                            }}
                            className="p-1 rounded-md text-[#8f9db2] hover:text-white hover:bg-white/10 shrink-0"
                          >
                            <Pencil size={13} />
                          </button>
                        </div>
                      )}

                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="px-1.5 py-0.5 rounded bg-[#A3E635]/15 border border-[#A3E635]/40 text-[#A3E635] font-bold">
                          {preset.form}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-white/8 text-[#cbd5e1] font-semibold">
                          {preset.style}
                        </span>
                        <span className="text-[#9fb0c7] tabular-nums">
                          OVR <strong className="text-[#f4f7f5]">{summary.avgOvr}</strong>
                        </span>
                        <span className="text-[#9fb0c7] tabular-nums">
                          Kond.{' '}
                          <strong
                            className={
                              summary.avgFit >= 80
                                ? 'text-[#10B981]'
                                : summary.avgFit >= 65
                                  ? 'text-amber-300'
                                  : 'text-red-400'
                            }
                          >
                            {summary.avgFit}%
                          </strong>
                        </span>
                        {summary.unavailableCount > 0 && (
                          <span className="inline-flex items-center gap-1 text-red-300 font-semibold">
                            <AlertTriangle size={11} />
                            {summary.unavailableCount} niedost.
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      aria-label={`Usuń ${preset.name}`}
                      onClick={() => handleDelete(preset)}
                      className="w-8 h-8 rounded-lg bg-red-500/10 hover:bg-red-500/25 border border-red-400/25 text-red-300 grid place-items-center shrink-0 transition-colors"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleApply(preset)}
                      className="flex-1 h-9 px-3 rounded-xl bg-[#A3E635] hover:bg-[#b8f052] text-[#0A0D12] font-bold text-xs transition-colors"
                    >
                      Użyj tego składu
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOverwrite(preset)}
                      className="h-9 px-3 rounded-xl bg-white/8 hover:bg-white/14 border border-white/12 text-[#d7e0ec] font-semibold text-xs inline-flex items-center gap-1.5 transition-colors shrink-0"
                    >
                      <RefreshCw size={13} />
                      Nadpisz
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
