import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Ban,
  Bookmark,
  BriefcaseMedical,
  Check,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  CLUBS,
  FORM_ROWS,
  LEAGUES,
  PRESETS,
  shortPlayerName,
} from '../game/data';
import { bestXI, fitBench } from '../game/engine';
import { getEffectiveOvr } from '../game/form';
import { markPlayerPhotoBroken, usePlayerPhoto } from '../game/mediaCache';
import { getIntlMatchSquad, getNation, getNextIntlOpponent } from '../game/nations';
import {
  DETAILED_POS_SHORT,
  getDetailedPositionPenalty,
  getPrimaryDetailedPos,
  getSlotDetailedPosition,
} from '../game/positions';
import {
  getNationFlag,
  getOvrCircleClass,
  getPosLineBadgeClass,
} from '../game/skHelpers';
import {
  MAX_LINEUP_PRESETS,
  createLineupPreset,
} from '../game/lineupPresets';
import type {
  CareerState,
  FormKey,
  Player,
  Position,
  PresetStyle,
  SavedLineupPreset,
} from '../game/types';
import { BottomSheet } from './BottomSheet';
import { ClubBadge } from './ClubBadge';

export interface PreMatchConfirmPayload {
  xi: Array<number | null>;
  form: FormKey;
  style: CareerState['style'];
  ins: [number, number, number, number];
  bench?: number[];
}

interface PreMatchLineupModalProps {
  open: boolean;
  state: CareerState;
  kind: 'club' | 'intl';
  fixture?: [string, string];
  onCancel: () => void;
  onConfirm: (payload: PreMatchConfirmPayload) => void;
  onSavePresets?: (next: SavedLineupPreset[]) => void;
}

const QUICK_FORMATIONS: FormKey[] = ['4-3-3', '4-2-3-1', '4-4-2', '3-5-2'];
const ALL_FORMATIONS = Object.keys(FORM_ROWS) as FormKey[];
const ALL_STYLES = Object.keys(PRESETS) as PresetStyle[];

function isPlayerUnavailable(p: Player | undefined, isIntl: boolean): boolean {
  if (!p) return true;
  if (p.inj > 0 || (p.susp ?? 0) > 0) return true;
  if (!isIntl && p.loanBackTo) return true;
  return false;
}

function getFitnessBarColor(f: number): string {
  if (f >= 80) return 'bg-[#10B981]';
  if (f >= 60) return 'bg-amber-400';
  return 'bg-red-500';
}

function PitchAvatar({
  player,
  clubName,
  primaryColor,
  secondaryColor,
}: {
  player: Player;
  clubName: string;
  primaryColor: string;
  secondaryColor: string;
}) {
  const photo = usePlayerPhoto(player.n, clubName, true);
  const [failed, setFailed] = useState(false);

  if (photo && !failed) {
    return (
      <img
        src={photo}
        alt={player.n}
        onError={() => {
          setFailed(true);
          markPlayerPhotoBroken(player.n);
        }}
        className="w-10 h-10 sm:w-11 sm:h-11 rounded-full object-cover object-top bg-[#0d141c] border border-white/25 shadow-md"
      />
    );
  }

  return (
    <div
      className="w-10 h-10 sm:w-11 sm:h-11 rounded-full grid place-items-center text-xs sm:text-sm font-black shadow-md border-2"
      style={{
        backgroundColor: primaryColor,
        borderColor: secondaryColor,
        color: '#ffffff',
        textShadow: '0 1px 3px rgba(0,0,0,0.85)',
      }}
    >
      {player.num}
    </div>
  );
}

function BenchAvatar({
  player,
  clubName,
  primaryColor,
  secondaryColor,
}: {
  player: Player;
  clubName: string;
  primaryColor: string;
  secondaryColor: string;
}) {
  const photo = usePlayerPhoto(player.n, clubName, true);
  const [failed, setFailed] = useState(false);

  if (photo && !failed) {
    return (
      <img
        src={photo}
        alt={player.n}
        onError={() => {
          setFailed(true);
          markPlayerPhotoBroken(player.n);
        }}
        className="w-9 h-9 rounded-full object-cover object-top bg-[#0d141c] border border-white/20 shrink-0"
      />
    );
  }

  return (
    <div
      className="w-9 h-9 rounded-full grid place-items-center text-xs font-black border shrink-0"
      style={{
        backgroundColor: primaryColor,
        borderColor: secondaryColor,
        color: '#ffffff',
        textShadow: '0 1px 2px rgba(0,0,0,0.85)',
      }}
    >
      {player.num}
    </div>
  );
}

function pickBestIntlXI(squad: Player[], form: FormKey): Array<number | null> {
  const avail = squad
    .filter((p) => !p.inj && !p.susp)
    .sort((a, b) => getEffectiveOvr(b) - getEffectiveOvr(a));
  const rowPattern = FORM_ROWS[form] || FORM_ROWS['4-3-3'] || 'OOOO,PPP,NNN';
  const slots: Position[] = ['B', ...(rowPattern.replace(/,/g, '').split('') as Position[])];
  const out = slots.map((pos) => {
    const idx = avail.findIndex((p) => p.p === pos);
    return idx >= 0 ? avail.splice(idx, 1)[0].id : null;
  });
  return out.map((id) => id ?? avail.shift()?.id ?? null);
}

function buildAutoFitXI(
  currentXI: Array<number | null>,
  squad: Player[],
  form: FormKey,
  isIntl: boolean
): Array<number | null> {
  const rowPattern = FORM_ROWS[form] || FORM_ROWS['4-3-3'] || 'OOOO,PPP,NNN';
  const slots: Position[] = ['B', ...(rowPattern.replace(/,/g, '').split('') as Position[])];
  const used = new Set<number>();

  const next = slots.map((_, i) => {
    const p = squad.find((x) => x.id === currentXI[i]);
    if (!p || isPlayerUnavailable(p, isIntl) || used.has(p.id)) return null;
    used.add(p.id);
    return p.id;
  });

  return next.map((id, i) => {
    if (id !== null) return id;
    const slotPos = slots[i];
    const replacement = squad
      .filter((p) => !isPlayerUnavailable(p, isIntl) && !used.has(p.id))
      .sort((a, b) => {
        const aMatch = a.p === slotPos ? 0 : a.p === 'B' || slotPos === 'B' ? 12 : 5;
        const bMatch = b.p === slotPos ? 0 : b.p === 'B' || slotPos === 'B' ? 12 : 5;
        return getEffectiveOvr(b) - bMatch - (getEffectiveOvr(a) - aMatch);
      })[0];
    if (replacement) {
      used.add(replacement.id);
      return replacement.id;
    }
    return null;
  });
}

function buildFormationRows(form: FormKey): Array<Array<{ slotIdx: number; basePos: Position }>> {
  const rowPattern = FORM_ROWS[form] || FORM_ROWS['4-3-3'] || 'OOOO,PPP,NNN';
  const rows = rowPattern.split(',');
  const result: Array<Array<{ slotIdx: number; basePos: Position }>> = [];
  let cursor = 1;

  // Build outfield rows in top-down pitch order (N -> P -> O)
  const outfieldRows: Array<Array<{ slotIdx: number; basePos: Position }>> = [];
  for (const row of rows) {
    const cells: Array<{ slotIdx: number; basePos: Position }> = [];
    for (let k = 0; k < row.length; k++) {
      cells.push({ slotIdx: cursor, basePos: row[k] as Position });
      cursor++;
    }
    outfieldRows.push(cells);
  }
  outfieldRows.reverse().forEach((r) => result.push(r));
  result.push([{ slotIdx: 0, basePos: 'B' }]);
  return result;
}

export function PreMatchLineupModal({
  open,
  state,
  kind,
  fixture,
  onCancel,
  onConfirm,
  onSavePresets,
}: PreMatchLineupModalProps) {
  const isIntl = kind === 'intl';
  const isNationalOnly = state.mode === 'national';

  const squad = useMemo(() => {
    if (isIntl) return getIntlMatchSquad(state);
    return state.squads[state.club] || [];
  }, [isIntl, state]);

  const playerMap = useMemo(() => {
    const map = new Map<number, Player>();
    squad.forEach((p) => map.set(p.id, p));
    return map;
  }, [squad]);

  const initialForm: FormKey = FORM_ROWS[state.form] ? state.form : '4-3-3';
  const initialStyle: CareerState['style'] = state.style || 'Zrównoważony';
  const initialIns: [number, number, number, number] =
    Array.isArray(state.ins) && state.ins.length === 4
      ? ([state.ins[0], state.ins[1], state.ins[2], state.ins[3]] as [number, number, number, number])
      : ([3, 3, 3, 3] as [number, number, number, number]);

  const initialXI = useMemo<Array<number | null>>(() => {
    if (isIntl && !isNationalOnly) {
      return pickBestIntlXI(squad, initialForm);
    }
    const base = Array.isArray(state.xi) && state.xi.length === 11 ? [...state.xi] : bestXI(squad, initialForm);
    return base.map((id) => (id !== null && playerMap.has(id) ? id : null));
  }, [isIntl, isNationalOnly, squad, initialForm, state.xi, playerMap]);

  const [form, setForm] = useState<FormKey>(initialForm);
  const [style, setStyle] = useState<CareerState['style']>(initialStyle);
  const [ins, setIns] = useState<[number, number, number, number]>(initialIns);
  const [xi, setXI] = useState<Array<number | null>>(initialXI);
  const [selectedSlot, setSelectedSlot] = useState<number>(0);
  const [posFilter, setPosFilter] = useState<'ALL' | Position>('ALL');
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [showSaveInline, setShowSaveInline] = useState(false);
  const [presetNameInput, setPresetNameInput] = useState('');
  const presets = state.lineupPresets || [];

  const handleLoadPreset = (preset: SavedLineupPreset) => {
    const validIds = new Set(squad.map((p) => p.id));
    const loadedXI = preset.xi
      .slice(0, 11)
      .map((id) => (id !== null && validIds.has(id) ? id : null));
    while (loadedXI.length < 11) loadedXI.push(null);
    const nextForm: FormKey = FORM_ROWS[preset.form] ? preset.form : form;
    const nextIns: [number, number, number, number] =
      Array.isArray(preset.ins) && preset.ins.length === 4
        ? [preset.ins[0], preset.ins[1], preset.ins[2], preset.ins[3]]
        : ins;
    setForm(nextForm);
    setStyle(preset.style || 'Zrównoważony');
    setIns(nextIns);
    setXI(loadedXI);
    setActivePresetId(preset.id);
  };

  const handleSaveCurrentAsPreset = () => {
    if (!onSavePresets || presets.length >= MAX_LINEUP_PRESETS) return;
    const name = presetNameInput.trim() || `Skład ${presets.length + 1}`;
    const created = createLineupPreset(name, state, {
      xi,
      form,
      style,
      ins,
    });
    onSavePresets([...presets, created]);
    setActivePresetId(created.id);
    setPresetNameInput('');
    setShowSaveInline(false);
  };

  // Matchup metadata
  const myClub = CLUBS[state.club];
  const myNat = state.intl ? getNation(state.intl.nationCode) : null;
  const intlOppInfo = state.intl ? getNextIntlOpponent(state.intl) : null;
  const oppNat = intlOppInfo ? getNation(intlOppInfo.code) : null;

  const homeClubId = fixture?.[0] ?? state.club;
  const awayClubId = fixture?.[1] ?? state.club;
  const isHome = isIntl ? Boolean(intlOppInfo?.isHome) : homeClubId === state.club;

  const teamPrimary = isIntl
    ? myNat?.color1 || '#10B981'
    : state.kits?.home?.primary || myClub?.primary || '#1e2636';
  const teamSecondary = isIntl
    ? myNat?.color2 || '#ffffff'
    : state.kits?.home?.secondary || myClub?.secondary || '#A3E635';
  const teamClubName = isIntl ? myNat?.name || '' : myClub?.name || '';

  const xiSet = useMemo(
    () => new Set(xi.filter((id): id is number => id !== null)),
    [xi]
  );

  const pitchRows = useMemo(() => buildFormationRows(form), [form]);

  const unavailableInXICount = useMemo(() => {
    return xi.reduce<number>((acc, id) => {
      const p = id !== null ? playerMap.get(id) : undefined;
      return acc + (isPlayerUnavailable(p, isIntl) ? 1 : 0);
    }, 0);
  }, [xi, playerMap, isIntl]);

  const tempChangesCount = useMemo(() => {
    let diff = 0;
    for (let i = 0; i < 11; i++) {
      if (xi[i] !== initialXI[i]) diff++;
    }
    if (form !== initialForm) diff++;
    if (style !== initialStyle) diff++;
    return diff;
  }, [xi, initialXI, form, initialForm, style, initialStyle]);

  const avgStats = useMemo(() => {
    const active = xi
      .map((id) => (id !== null ? playerMap.get(id) : undefined))
      .filter((p): p is Player => Boolean(p));
    if (active.length === 0) return { ovr: 0, fit: 0 };
    const ovr = Math.round(active.reduce((s, p) => s + getEffectiveOvr(p), 0) / active.length);
    const fit = Math.round(active.reduce((s, p) => s + p.f, 0) / active.length);
    return { ovr, fit };
  }, [xi, playerMap]);

  const benchList = useMemo(() => {
    const out = squad.filter((p) => !xiSet.has(p.id));
    const filtered = posFilter === 'ALL' ? out : out.filter((p) => p.p === posFilter);
    return [...filtered].sort((a, b) => {
      const aUnavail = isPlayerUnavailable(a, isIntl) ? 1 : 0;
      const bUnavail = isPlayerUnavailable(b, isIntl) ? 1 : 0;
      if (aUnavail !== bUnavail) return aUnavail - bUnavail;
      return getEffectiveOvr(b) - getEffectiveOvr(a);
    });
  }, [squad, xiSet, posFilter, isIntl]);

  const handleChangeFormation = (nextForm: FormKey) => {
    setForm(nextForm);
    // Keep current players in matching slots where possible
    setXI((prev) => {
      const copy = [...prev];
      while (copy.length < 11) copy.push(null);
      return copy.slice(0, 11);
    });
  };

  const handleChangeStyle = (nextStyle: PresetStyle) => {
    setStyle(nextStyle);
    const preset = PRESETS[nextStyle];
    if (preset) setIns([...preset] as [number, number, number, number]);
  };

  const handleBestXI = () => {
    setXI(isIntl ? pickBestIntlXI(squad, form) : bestXI(squad, form));
  };

  const handleReplaceUnavailable = () => {
    setXI((prev) => buildAutoFitXI(prev, squad, form, isIntl));
  };

  const handleResetInitial = () => {
    setForm(initialForm);
    setStyle(initialStyle);
    setIns(initialIns);
    setXI([...initialXI]);
    setSelectedSlot(0);
  };

  const handlePitchSlotTap = (slotIdx: number) => {
    if (slotIdx === selectedSlot) return;
    setXI((prev) => {
      const next = [...prev];
      const tmp = next[selectedSlot] ?? null;
      next[selectedSlot] = next[slotIdx] ?? null;
      next[slotIdx] = tmp;
      return next;
    });
    setSelectedSlot(slotIdx);
  };

  const handleBenchPlayerTap = (player: Player) => {
    if (isPlayerUnavailable(player, isIntl)) return;
    setXI((prev) => {
      const next = [...prev];
      const existingIdx = next.indexOf(player.id);
      if (existingIdx >= 0) {
        const tmp = next[selectedSlot] ?? null;
        next[selectedSlot] = player.id;
        next[existingIdx] = tmp;
      } else {
        next[selectedSlot] = player.id;
      }
      return next;
    });
  };

  const handleConfirm = () => {
    const nextBench = !isIntl
      ? fitBench({ ...state, xi, form, style, ins })
      : undefined;
    onConfirm({
      xi,
      form,
      style,
      ins,
      bench: nextBench,
    });
  };

  const selectedSlotPos = getSlotDetailedPosition(
    form,
    selectedSlot,
    !isIntl && form === initialForm && state.tacticMode === 'freeform',
    !isIntl && form === initialForm ? state.customCoords : undefined
  );
  const selectedSlotPlayer =
    xi[selectedSlot] !== null && xi[selectedSlot] !== undefined
      ? playerMap.get(xi[selectedSlot] as number)
      : undefined;

  const competitionLabel = isIntl
    ? intlOppInfo?.label || 'Mecz reprezentacyjny'
    : `${LEAGUES[state.league]?.name || 'Liga'} · Kolejka ${state.round + 1}`;

  const headerNode = (
    <div className="flex items-center gap-2.5 min-w-0">
      {isIntl ? (
        <div className="flex items-center gap-1.5 text-2xl leading-none shrink-0">
          <span>{isHome ? myNat?.flag : oppNat?.flag}</span>
          <span className="text-[11px] font-bold text-[#8f9db2]">vs</span>
          <span>{isHome ? oppNat?.flag : myNat?.flag}</span>
        </div>
      ) : (
        <div className="flex items-center gap-1.5 shrink-0">
          <ClubBadge
            id={homeClubId}
            custom={homeClubId === state.club ? state.crest : null}
            size={30}
          />
          <span className="text-[10px] font-bold text-[#8f9db2]">vs</span>
          <ClubBadge
            id={awayClubId}
            custom={awayClubId === state.club ? state.crest : null}
            size={30}
          />
        </div>
      )}
    </div>
  );

  const titleText = isIntl
    ? `${isHome ? myNat?.name || '' : oppNat?.name || ''} – ${isHome ? oppNat?.name || '' : myNat?.name || ''}`
    : `${CLUBS[homeClubId]?.name || homeClubId} – ${CLUBS[awayClubId]?.name || awayClubId}`;

  const footerNode = (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs">
        <div className="flex items-center gap-3 text-[#c6d0df] tabular-nums">
          <span>
            Śr. OVR: <strong className="text-[#f4f7f5]">{avgStats.ovr}</strong>
          </span>
          <span>
            Kondycja:{' '}
            <strong
              className={
                avgStats.fit >= 80
                  ? 'text-[#10B981]'
                  : avgStats.fit >= 65
                    ? 'text-amber-300'
                    : 'text-red-400'
              }
            >
              {avgStats.fit}%
            </strong>
          </span>
        </div>
        {unavailableInXICount > 0 ? (
          <span className="inline-flex items-center gap-1 text-red-300 font-semibold">
            <AlertTriangle size={12} />
            {unavailableInXICount} niedost. w XI (auto-zamiana)
          </span>
        ) : (
          <span className="text-[#A3E635] font-semibold">
            {tempChangesCount > 0 ? `Zmiany tymczasowe: ${tempChangesCount}` : 'Skład początkowy'}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onCancel}
          className="h-11 px-4 rounded-xl bg-[#1a2230] hover:bg-[#232d3f] border border-white/12 text-sm font-semibold text-[#d7e0ec] transition-colors shrink-0"
        >
          Wróć
        </button>
        <button
          type="button"
          onClick={handleConfirm}
          className="flex-1 h-11 px-5 rounded-xl bg-[#A3E635] hover:bg-[#b8f052] text-[#0A0D12] font-display text-lg tracking-wide flex items-center justify-center gap-2 transition-colors shadow-[0_6px_20px_rgba(163,230,53,0.25)]"
        >
          <Play size={17} fill="currentColor" />
          <span>Rozpocznij mecz</span>
        </button>
      </div>
    </div>
  );

  return (
    <BottomSheet
      open={open}
      onClose={onCancel}
      headerLeft={headerNode}
      title={titleText}
      subtitle={`${competitionLabel} · ${isHome ? 'Dom' : 'Wyjazd'}`}
      maxWidthClass="sm:max-w-3xl"
      ariaLabel="Wybierz skład przed meczem"
      footer={footerNode}
    >
      <div className="space-y-3.5 pb-1">
        {/* Temporary lineup notice */}
        <div className="flex items-center justify-between gap-2 rounded-xl bg-[#A3E635]/10 border border-[#A3E635]/35 px-3 py-2 text-[11px] sm:text-xs text-[#d9f99d]">
          <span className="font-semibold">
            Tymczasowy skład na ten mecz — po gwizdku końcowym wróci Twój początkowy skład.
          </span>
          {tempChangesCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-[#A3E635] text-[#0A0D12] font-black tabular-nums shrink-0">
              +{tempChangesCount}
            </span>
          )}
        </div>

        {/* Saved Lineup Presets Bar */}
        {(presets.length > 0 || onSavePresets) && (
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[#8f9db2] uppercase tracking-wider shrink-0 pr-0.5">
                <Bookmark size={12} className="text-[#A3E635]" />
                Składy:
              </span>
              {presets.map((preset) => {
                const active = activePresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleLoadPreset(preset)}
                    className={`h-7 px-2.5 rounded-lg text-[11px] font-bold border whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-[#A3E635] text-[#0A0D12] border-[#A3E635]'
                        : 'bg-[#131822] text-[#d7e0ec] border-white/12 hover:border-[#A3E635]/50'
                    }`}
                  >
                    {preset.name}{' '}
                    <span className={active ? 'text-[#0A0D12]/70' : 'text-[#8f9db2]'}>
                      {preset.form}
                    </span>
                  </button>
                );
              })}
              {onSavePresets && presets.length < MAX_LINEUP_PRESETS && !showSaveInline && (
                <button
                  type="button"
                  onClick={() => setShowSaveInline(true)}
                  className="h-7 px-2 rounded-lg bg-white/6 hover:bg-white/12 border border-dashed border-white/25 text-[#A3E635] text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
                >
                  <Plus size={12} />
                  Zapisz
                </button>
              )}
            </div>

            {showSaveInline && onSavePresets && (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  autoFocus
                  maxLength={28}
                  value={presetNameInput}
                  onChange={(e) => setPresetNameInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveCurrentAsPreset();
                    if (e.key === 'Escape') setShowSaveInline(false);
                  }}
                  placeholder="Nazwa składu, np. Rotacja..."
                  className="flex-1 h-8 px-2.5 rounded-lg bg-[#0A0D12] border border-[#A3E635]/60 text-xs text-[#f4f7f5] placeholder:text-[#6f7e95] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleSaveCurrentAsPreset}
                  className="h-8 px-2.5 rounded-lg bg-[#A3E635] text-[#0A0D12] text-xs font-bold inline-flex items-center gap-1 shrink-0"
                >
                  <Check size={13} strokeWidth={2.6} />
                  OK
                </button>
                <button
                  type="button"
                  onClick={() => setShowSaveInline(false)}
                  className="h-8 px-2 rounded-lg bg-white/8 text-[#a9b4c4] text-xs font-semibold shrink-0"
                >
                  Anuluj
                </button>
              </div>
            )}
          </div>
        )}

        {/* Formation, Style & Quick Actions */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {QUICK_FORMATIONS.map((fKey) => {
              const active = form === fKey;
              return (
                <button
                  key={fKey}
                  type="button"
                  onClick={() => handleChangeFormation(fKey)}
                  className={`h-8 px-2.5 rounded-lg text-[11px] font-bold border transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#A3E635] text-[#0A0D12] border-[#A3E635]'
                      : 'bg-[#131822] text-[#c6d0df] border-white/12 hover:border-white/25'
                  }`}
                >
                  {fKey}
                </button>
              );
            })}

            <select
              aria-label="Wszystkie formacje"
              value={form}
              onChange={(e) => handleChangeFormation(e.target.value as FormKey)}
              className="h-8 px-2 rounded-lg bg-[#131822] border border-white/15 text-[11px] font-semibold text-[#f4f7f5] focus:outline-none focus:border-[#A3E635]"
            >
              {ALL_FORMATIONS.map((fKey) => (
                <option key={fKey} value={fKey}>
                  {fKey}
                </option>
              ))}
            </select>

            <select
              aria-label="Styl gry"
              value={style}
              onChange={(e) => {
                const v = e.target.value;
                if (v === 'Własny') return;
                handleChangeStyle(v as PresetStyle);
              }}
              className="h-8 px-2 rounded-lg bg-[#131822] border border-white/15 text-[11px] font-semibold text-[#f4f7f5] focus:outline-none focus:border-[#A3E635] ml-auto"
            >
              {style === 'Własny' && <option value="Własny">Styl: Własny</option>}
              {ALL_STYLES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleBestXI}
              className="h-8 px-2.5 rounded-lg bg-[#10B981]/15 hover:bg-[#10B981]/25 border border-[#10B981]/45 text-[#6ee7b7] text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <Sparkles size={13} />
              Najlepsza 11
            </button>

            <button
              type="button"
              onClick={handleResetInitial}
              className="h-8 px-2.5 rounded-lg bg-[#131822] hover:bg-[#1d2534] border border-white/15 text-[#d7e0ec] text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <RotateCcw size={13} />
              Przywróć początkowy
            </button>

            {unavailableInXICount > 0 && (
              <button
                type="button"
                onClick={handleReplaceUnavailable}
                className="h-8 px-2.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-400/55 text-red-200 text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors"
              >
                <ArrowLeftRight size={13} />
                Zastąp niedostępnych ({unavailableInXICount})
              </button>
            )}
          </div>
        </div>

        {/* Interactive Turf Pitch */}
        <div
          className="relative rounded-2xl overflow-hidden border border-emerald-500/30 shadow-inner px-2 py-3.5 sm:px-4 sm:py-4 select-none"
          style={{
            background:
              'repeating-linear-gradient(180deg, #123e27 0px, #123e27 32px, #0f3521 32px, #0f3521 64px)',
          }}
        >
          {/* Pitch Markings */}
          <div className="pointer-events-none absolute inset-2.5 rounded-xl border border-white/20" />
          <div className="pointer-events-none absolute left-2.5 right-2.5 top-1/2 -translate-y-1/2 h-px bg-white/18" />
          <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-16 sm:w-20 sm:h-20 rounded-full border border-white/18" />
          <div className="pointer-events-none absolute left-1/2 bottom-2.5 -translate-x-1/2 w-32 sm:w-44 h-12 sm:h-14 border border-b-0 border-white/20 rounded-t-sm" />
          <div className="pointer-events-none absolute left-1/2 top-2.5 -translate-x-1/2 w-32 sm:w-44 h-10 sm:h-12 border border-t-0 border-white/16 rounded-b-sm" />

          <div className="relative z-10 flex flex-col gap-3 sm:gap-4">
            {pitchRows.map((row, rIdx) => (
              <div
                key={rIdx}
                className="flex items-start justify-around gap-1 sm:gap-2"
              >
                {row.map(({ slotIdx }) => {
                  const pId = xi[slotIdx];
                  const p = pId !== null && pId !== undefined ? playerMap.get(pId) : undefined;
                  const isSelected = selectedSlot === slotIdx;
                  const slotPos = getSlotDetailedPosition(
                    form,
                    slotIdx,
                    !isIntl && form === initialForm && state.tacticMode === 'freeform',
                    !isIntl && form === initialForm ? state.customCoords : undefined
                  );
                  const unavail = p ? isPlayerUnavailable(p, isIntl) : true;
                  const pen = p ? getDetailedPositionPenalty(p, slotPos) : null;
                  const effOvr = p ? getEffectiveOvr(p) : 0;

                  return (
                    <button
                      key={slotIdx}
                      type="button"
                      onClick={() => handlePitchSlotTap(slotIdx)}
                      className={`group relative flex flex-col items-center min-w-[62px] sm:min-w-[76px] max-w-[92px] rounded-xl px-1 py-1 transition-all ${
                        isSelected
                          ? 'bg-[#A3E635]/20 ring-2 ring-[#A3E635] scale-[1.03]'
                          : 'hover:bg-white/10'
                      }`}
                    >
                      <div className="relative">
                        {p ? (
                          <PitchAvatar
                            player={p}
                            clubName={teamClubName}
                            primaryColor={teamPrimary}
                            secondaryColor={teamSecondary}
                          />
                        ) : (
                          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full grid place-items-center bg-[#0A0D12]/70 border-2 border-dashed border-white/40 text-white/60 text-xs font-bold">
                            ?
                          </div>
                        )}

                        {/* Slot OVR pill */}
                        {p && (
                          <span
                            className={`absolute -top-1 -right-2 px-1 min-w-[20px] h-[16px] rounded-full text-[9.5px] font-black grid place-items-center tabular-nums border ${getOvrCircleClass(
                              effOvr
                            )}`}
                          >
                            {effOvr}
                          </span>
                        )}

                        {/* Injury / Suspension warning */}
                        {p && unavail && (
                          <span
                            title="Niedostępny"
                            className="absolute -bottom-0.5 -left-1.5 w-4 h-4 rounded-full bg-red-600 border border-white/80 grid place-items-center text-white shadow"
                          >
                            {p.inj > 0 ? (
                              <BriefcaseMedical size={9} strokeWidth={2.8} />
                            ) : (
                              <Ban size={9} strokeWidth={2.8} />
                            )}
                          </span>
                        )}

                        {/* Position penalty indicator */}
                        {p && !unavail && pen && pen.penalty > 0 && (
                          <span
                            title={pen.label}
                            className={`absolute -bottom-0.5 -left-1.5 px-1 h-4 rounded-full text-[8.5px] font-black grid place-items-center border border-black/40 ${
                              pen.severity === 'red'
                                ? 'bg-red-500 text-white'
                                : 'bg-amber-400 text-[#0A0D12]'
                            }`}
                          >
                            -{pen.penalty}
                          </span>
                        )}
                      </div>

                      {/* Thin fitness bar */}
                      {p && (
                        <div className="w-9 sm:w-10 h-1 mt-1 rounded-full bg-black/55 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${getFitnessBarColor(p.f)}`}
                            style={{ width: `${Math.max(8, Math.min(100, p.f))}%` }}
                          />
                        </div>
                      )}

                      {/* Player Name */}
                      <span
                        className={`mt-0.5 px-1.5 py-0.2 rounded text-[10px] sm:text-[10.5px] font-bold leading-tight truncate max-w-full ${
                          unavail && p
                            ? 'bg-red-950/90 text-red-200 border border-red-500/40'
                            : 'bg-[#0A0D12]/80 text-[#f4f7f5]'
                        }`}
                      >
                        {p ? shortPlayerName(p.n) : 'Wolny slot'}
                      </span>

                      {/* Slot detailed pos */}
                      <span className="mt-0.5 text-[8.5px] font-bold tracking-wider uppercase text-white/75 leading-none">
                        {DETAILED_POS_SHORT[slotPos]}
                      </span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Hint + Position Filter */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-[11px] sm:text-xs text-[#a9b4c4] flex items-center gap-1.5 flex-wrap">
              <span>Slot:</span>
              <span className="px-1.5 py-0.5 rounded bg-[#A3E635] text-[#0A0D12] font-black text-[10px]">
                {DETAILED_POS_SHORT[selectedSlotPos]}
              </span>
              <span className="text-[#f4f7f5] font-semibold">
                {selectedSlotPlayer ? shortPlayerName(selectedSlotPlayer.n) : 'Wolny'}
              </span>
              <span className="text-[#6f7e95]">— wybierz rezerwowego poniżej</span>
            </div>

            <div className="flex items-center gap-1">
              {(['ALL', 'B', 'O', 'P', 'N'] as const).map((fp) => {
                const active = posFilter === fp;
                const label = fp === 'ALL' ? 'Wszyscy' : fp;
                return (
                  <button
                    key={fp}
                    type="button"
                    onClick={() => setPosFilter(fp)}
                    className={`h-7 px-2 rounded-lg text-[10.5px] font-bold border transition-colors ${
                      active
                        ? 'bg-[#A3E635]/20 text-[#A3E635] border-[#A3E635]/55'
                        : 'bg-[#131822] text-[#9fb0c7] border-white/10 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bench & Reserves List */}
          <div className="rounded-2xl bg-[#131822] border border-white/10 divide-y divide-white/8 overflow-hidden max-h-[260px] overflow-y-auto">
            {benchList.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-[#8f9db2]">
                Brak innych zawodników na tej pozycji.
              </div>
            ) : (
              benchList.map((p) => {
                const unavail = isPlayerUnavailable(p, isIntl);
                const effOvr = getEffectiveOvr(p);
                const pen = getDetailedPositionPenalty(p, selectedSlotPos);
                const detPos = getPrimaryDetailedPos(p);

                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={unavail}
                    onClick={() => handleBenchPlayerTap(p)}
                    className={`w-full px-3 py-2 flex items-center gap-2.5 text-left transition-colors ${
                      unavail
                        ? 'opacity-55 cursor-not-allowed bg-red-950/15'
                        : 'hover:bg-white/6 active:bg-[#A3E635]/10'
                    }`}
                  >
                    <div className="flex flex-col items-center shrink-0">
                      <BenchAvatar
                        player={p}
                        clubName={teamClubName}
                        primaryColor={teamPrimary}
                        secondaryColor={teamSecondary}
                      />
                      <div className="w-8 h-1 mt-1 rounded-full bg-black/50 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${getFitnessBarColor(p.f)}`}
                          style={{ width: `${Math.max(8, Math.min(100, p.f))}%` }}
                        />
                      </div>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-[11px] font-black text-[#8f9db2] tabular-nums w-5 shrink-0">
                          {p.num}
                        </span>
                        <span className="text-xs leading-none shrink-0">
                          {getNationFlag(p.nat)}
                        </span>
                        <span className="text-xs sm:text-[13px] font-bold text-[#f4f7f5] truncate">
                          {p.n}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`px-1.5 py-0.2 rounded text-[9.5px] font-bold border ${getPosLineBadgeClass(
                            p
                          )}`}
                        >
                          {DETAILED_POS_SHORT[detPos]}
                        </span>
                        <span className="text-[10.5px] text-[#8f9db2] tabular-nums">
                          {p.f}% kond.
                        </span>
                        {!unavail && pen.penalty > 0 && (
                          <span
                            className={`text-[10px] font-semibold ${
                              pen.severity === 'red' ? 'text-red-300' : 'text-amber-300'
                            }`}
                          >
                            ({pen.penalty === 12 ? '-12' : `-${pen.penalty}`} na{' '}
                            {DETAILED_POS_SHORT[selectedSlotPos]})
                          </span>
                        )}
                        {p.inj > 0 && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-red-500/20 border border-red-400/40 text-red-300 text-[9.5px] font-bold">
                            <BriefcaseMedical size={10} />
                            KONT. {p.inj}
                          </span>
                        )}
                        {(p.susp ?? 0) > 0 && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-red-500/20 border border-red-400/40 text-red-300 text-[9.5px] font-bold">
                            <Ban size={10} />
                            ZAW. {p.susp}
                          </span>
                        )}
                        {!isIntl && p.loanBackTo && (
                          <span className="px-1.5 py-0.2 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[9.5px] font-bold">
                            WYPOŻ.
                          </span>
                        )}
                      </div>
                    </div>

                    <div
                      className={`w-8 h-8 rounded-full border grid place-items-center text-xs font-black tabular-nums shrink-0 ${getOvrCircleClass(
                        effOvr
                      )}`}
                    >
                      {effOvr}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    </BottomSheet>
  );
}
