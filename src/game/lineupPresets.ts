import { FORM_ROWS } from './data';
import { fitBench } from './engine';
import { getEffectiveOvr } from './form';
import type {
  CareerState,
  FormKey,
  Player,
  SavedLineupPreset,
} from './types';

export const MAX_LINEUP_PRESETS = 8;

export const QUICK_LINEUP_NAMES = [
  'Podstawowy',
  'Rotacja',
  'Ofensywny',
  'Defensywny',
  'Na silnych',
];

export interface LineupPresetOverrides {
  xi?: Array<number | null>;
  bench?: number[];
  form?: FormKey;
  style?: CareerState['style'];
  ins?: [number, number, number, number];
}

export function createLineupPreset(
  name: string,
  state: CareerState,
  overrides?: LineupPresetOverrides
): SavedLineupPreset {
  const form: FormKey = overrides?.form && FORM_ROWS[overrides.form]
    ? overrides.form
    : FORM_ROWS[state.form]
      ? state.form
      : '4-3-3';
  const sameForm = form === state.form;
  const xi = overrides?.xi ? [...overrides.xi] : [...state.xi];
  const rawIns = overrides?.ins ?? state.ins;
  const ins: [number, number, number, number] =
    Array.isArray(rawIns) && rawIns.length === 4
      ? [rawIns[0], rawIns[1], rawIns[2], rawIns[3]]
      : [3, 3, 3, 3];

  const cleanName = name.trim().slice(0, 28) || 'Skład';

  return {
    id: `lp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    xi,
    bench: overrides?.bench
      ? [...overrides.bench]
      : state.bench
        ? [...state.bench]
        : fitBench({ ...state, xi, form }),
    form,
    style: overrides?.style ?? state.style ?? 'Zrównoważony',
    ins,
    tacticMode: sameForm ? state.tacticMode : 'fixed',
    customCoords:
      sameForm && state.customCoords
        ? structuredClone(state.customCoords)
        : undefined,
    roles: { ...(state.roles || {}) },
  };
}

export function overwriteLineupPreset(
  preset: SavedLineupPreset,
  state: CareerState
): SavedLineupPreset {
  const fresh = createLineupPreset(preset.name, state);
  return { ...fresh, id: preset.id };
}

export function applyLineupPreset(
  state: CareerState,
  preset: SavedLineupPreset
): CareerState {
  const squad = state.squads[state.club] || [];
  const squadIds = new Set(squad.map((p) => p.id));
  const form: FormKey = FORM_ROWS[preset.form] ? preset.form : state.form;
  const nextXI = preset.xi
    .slice(0, 11)
    .map((id) => (id !== null && squadIds.has(id) ? id : null));
  while (nextXI.length < 11) nextXI.push(null);

  const nextBench = preset.bench
    ? preset.bench.filter((id) => squadIds.has(id) && !nextXI.includes(id))
    : undefined;

  const ins: [number, number, number, number] =
    Array.isArray(preset.ins) && preset.ins.length === 4
      ? [preset.ins[0], preset.ins[1], preset.ins[2], preset.ins[3]]
      : state.ins;

  const nextState: CareerState = {
    ...state,
    xi: nextXI,
    form,
    style: preset.style || 'Zrównoważony',
    ins,
    tacticMode: preset.tacticMode ?? 'fixed',
    customCoords: preset.customCoords
      ? structuredClone(preset.customCoords)
      : undefined,
    roles: { ...(preset.roles || {}) },
  };

  nextState.bench = nextBench && nextBench.length > 0 ? nextBench : fitBench(nextState);
  return nextState;
}

export function getLineupPresetSummary(
  preset: SavedLineupPreset,
  squad: Player[],
  isIntl = false
): { validCount: number; unavailableCount: number; avgOvr: number; avgFit: number } {
  const byId = new Map<number, Player>();
  squad.forEach((p) => byId.set(p.id, p));

  let validCount = 0;
  let unavailableCount = 0;
  let ovrSum = 0;
  let fitSum = 0;

  preset.xi.slice(0, 11).forEach((id) => {
    if (id === null) return;
    const p = byId.get(id);
    if (!p) return;
    validCount++;
    ovrSum += getEffectiveOvr(p);
    fitSum += p.f;
    if (p.inj > 0 || (p.susp ?? 0) > 0 || (!isIntl && p.loanBackTo)) {
      unavailableCount++;
    }
  });

  return {
    validCount,
    unavailableCount,
    avgOvr: validCount > 0 ? Math.round(ovrSum / validCount) : 0,
    avgFit: validCount > 0 ? Math.round(fitSum / validCount) : 0,
  };
}
