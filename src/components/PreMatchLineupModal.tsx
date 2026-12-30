import { useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Ban,
  Bookmark,
  BriefcaseMedical,
  Check,
  GripVertical,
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
import { BENCH_MAX, bestXI } from '../game/engine';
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

interface DragState {
  player: Player;
  from: 'bench' | 'reserves';
  x: number;
  y: number;
  targetZone: 'bench' | 'reserves' | null;
  targetBenchPlayerId: number | null;
  overQuickDrop: boolean;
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

function buildInitialBenchIds(
  squad: Player[],
  xiIds: Array<number | null>,
  savedBench: number[] | undefined,
  isIntl: boolean
): number[] {
  const xiSet = new Set(xiIds.filter((id): id is number => id !== null));
  const byId = new Map<number, Player>();
  squad.forEach((p) => byId.set(p.id, p));

  const kept: number[] = [];
  const used = new Set<number>();

  (savedBench || []).forEach((id) => {
    if (kept.length >= BENCH_MAX || xiSet.has(id) || used.has(id)) return;
    const p = byId.get(id);
    if (!p || isPlayerUnavailable(p, isIntl)) return;
    used.add(id);
    kept.push(id);
  });

  if (kept.length < BENCH_MAX) {
    const avail = squad
      .filter((p) => !isPlayerUnavailable(p, isIntl) && !xiSet.has(p.id) && !used.has(p.id))
      .sort((a, b) => getEffectiveOvr(b) - getEffectiveOvr(a));

    // Prefer keeping 1 GK on the bench if none is already there
    const hasGK = kept.some((id) => byId.get(id)?.p === 'B');
    if (!hasGK) {
      const gkIdx = avail.findIndex((p) => p.p === 'B');
      if (gkIdx >= 0) {
        const gk = avail.splice(gkIdx, 1)[0];
        used.add(gk.id);
        kept.push(gk.id);
      }
    }

    for (const p of avail) {
      if (kept.length >= BENCH_MAX) break;
      used.add(p.id);
      kept.push(p.id);
    }
  }

  return kept;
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

  const initialBench = useMemo<number[]>(() => {
    return buildInitialBenchIds(
      squad,
      initialXI,
      !isIntl || isNationalOnly ? state.bench : undefined,
      isIntl
    );
  }, [squad, initialXI, isIntl, isNationalOnly, state.bench]);

  const [form, setForm] = useState<FormKey>(initialForm);
  const [style, setStyle] = useState<CareerState['style']>(initialStyle);
  const [ins, setIns] = useState<[number, number, number, number]>(initialIns);
  const [xi, setXI] = useState<Array<number | null>>(initialXI);
  const [benchIds, setBenchIds] = useState<number[]>(initialBench);
  const [selectedSlot, setSelectedSlot] = useState<number>(0);
  const [swapPitchMode, setSwapPitchMode] = useState<boolean>(false);
  const [posFilter, setPosFilter] = useState<'ALL' | Position>('ALL');
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [showSaveInline, setShowSaveInline] = useState(false);
  const [presetNameInput, setPresetNameInput] = useState('');
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [moveToast, setMoveToast] = useState<string | null>(null);
  const presets = state.lineupPresets || [];

  // Refs for accurate pointer hit-testing & smooth auto-scroll during touch drag
  const benchZoneRef = useRef<HTMLDivElement | null>(null);
  const reservesZoneRef = useRef<HTMLDivElement | null>(null);
  const quickDropRef = useRef<HTMLDivElement | null>(null);
  const benchRowRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const dragStateRef = useRef<DragState | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const playerMapRef = useRef<Map<number, Player>>(playerMap);
  const benchIdsRef = useRef<number[]>(benchIds);

  useEffect(() => {
    benchIdsRef.current = benchIds;
  }, [benchIds]);

  useEffect(() => {
    playerMapRef.current = playerMap;
  }, [playerMap]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = (msg: string) => {
    setMoveToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setMoveToast(null);
      toastTimerRef.current = null;
    }, 2200);
  };

  const computeDropTarget = (
    x: number,
    y: number,
    from: 'bench' | 'reserves'
  ): {
    targetZone: 'bench' | 'reserves' | null;
    targetBenchPlayerId: number | null;
    overQuickDrop: boolean;
  } => {
    // 1. Highest priority: sticky floating quick-drop target bar
    const qRect = quickDropRef.current?.getBoundingClientRect();
    if (
      qRect &&
      y >= qRect.top - 16 &&
      y <= qRect.bottom + 20 &&
      x >= qRect.left - 24 &&
      x <= qRect.right + 24
    ) {
      return {
        targetZone: from === 'bench' ? 'reserves' : 'bench',
        targetBenchPlayerId: null,
        overQuickDrop: true,
      };
    }

    const benchRect = benchZoneRef.current?.getBoundingClientRect();
    const resRect = reservesZoneRef.current?.getBoundingClientRect();

    // Non-overlapping midpoint split between Bench and Reserves containers
    const hasBoth = Boolean(benchRect && resRect);
    const splitY = hasBoth ? (benchRect!.bottom + resRect!.top) / 2 : Infinity;

    const findBenchPlayerAtY = (): number | null => {
      let bestId: number | null = null;
      let bestDist = Infinity;
      for (const [pid, el] of benchRowRefs.current.entries()) {
        const r = el.getBoundingClientRect();
        if (y >= r.top && y <= r.bottom) return pid;
        const dist = Math.abs(y - (r.top + r.height / 2));
        if (dist < bestDist) {
          bestDist = dist;
          bestId = pid;
        }
      }
      return bestId;
    };

    if (benchRect && x >= benchRect.left - 36 && x <= benchRect.right + 36) {
      if (y >= benchRect.top - 28 && y < splitY && (hasBoth || y <= benchRect.bottom + 8)) {
        return {
          targetZone: 'bench',
          targetBenchPlayerId: findBenchPlayerAtY(),
          overQuickDrop: false,
        };
      }
    }

    if (resRect && x >= resRect.left - 36 && x <= resRect.right + 36) {
      if (y >= (hasBoth ? splitY : resRect.top - 12) && y <= resRect.bottom + 48) {
        return {
          targetZone: 'reserves',
          targetBenchPlayerId: null,
          overQuickDrop: false,
        };
      }
    }

    // If dragging from bench and pulled well below the bench box (even before Reserves scrolls in)
    if (from === 'bench' && benchRect && y > benchRect.bottom + 18) {
      return { targetZone: 'reserves', targetBenchPlayerId: null, overQuickDrop: false };
    }

    // If dragging from reserves and pulled well above the reserves box (even before Bench scrolls in)
    if (from === 'reserves' && resRect && y < resRect.top - 18) {
      return { targetZone: 'bench', targetBenchPlayerId: findBenchPlayerAtY(), overQuickDrop: false };
    }

    return { targetZone: null, targetBenchPlayerId: null, overQuickDrop: false };
  };

  useEffect(() => {
    if (!dragState) return;

    const scrollContainer = benchZoneRef.current?.closest('.overflow-y-auto') as HTMLElement | null;
    let rafId: number | null = null;

    const runAutoScroll = () => {
      const current = dragStateRef.current;
      if (!current || !scrollContainer) {
        rafId = null;
        return;
      }
      const sr = scrollContainer.getBoundingClientRect();
      const edge = 76;
      let delta = 0;
      if (current.y < sr.top + edge) {
        delta = -Math.max(4, Math.round((sr.top + edge - current.y) / 6));
      } else if (current.y > sr.bottom - edge) {
        delta = Math.max(4, Math.round((current.y - (sr.bottom - edge)) / 6));
      }
      if (delta !== 0) {
        scrollContainer.scrollTop += delta;
        const hit = computeDropTarget(current.x, current.y, current.from);
        if (
          hit.targetZone !== current.targetZone ||
          hit.targetBenchPlayerId !== current.targetBenchPlayerId ||
          hit.overQuickDrop !== current.overQuickDrop
        ) {
          const next = { ...current, ...hit };
          dragStateRef.current = next;
          setDragState(next);
        }
      }
      rafId = window.requestAnimationFrame(runAutoScroll);
    };

    rafId = window.requestAnimationFrame(runAutoScroll);

    const preventTouchScroll = (e: TouchEvent) => {
      if (dragStateRef.current) e.preventDefault();
    };

    const handleMove = (e: PointerEvent) => {
      const current = dragStateRef.current;
      if (!current) return;
      e.preventDefault();

      const hit = computeDropTarget(e.clientX, e.clientY, current.from);
      const next: DragState = {
        ...current,
        x: e.clientX,
        y: e.clientY,
        ...hit,
      };
      dragStateRef.current = next;
      setDragState(next);
    };

    const handleUp = () => {
      const current = dragStateRef.current;
      dragStateRef.current = null;
      setDragState(null);
      if (!current) return;

      const { player, from, targetZone, targetBenchPlayerId } = current;
      const pid = player.id;

      if (from === 'bench' && targetZone === 'reserves') {
        setBenchIds((prev) => prev.filter((id) => id !== pid));
        showToast(`Na rezerwę: ${shortPlayerName(player.n)}`);
        return;
      }

      if (from === 'reserves' && targetZone === 'bench') {
        if (isPlayerUnavailable(player, isIntl)) {
          showToast(`${shortPlayerName(player.n)} jest niedostępny`);
          return;
        }
        const currentBench = benchIdsRef.current;
        if (currentBench.includes(pid)) return;

        if (currentBench.length < BENCH_MAX) {
          setBenchIds((prev) => {
            if (prev.includes(pid)) return prev;
            const next = [...prev];
            if (targetBenchPlayerId !== null) {
              const targetIdx = next.indexOf(targetBenchPlayerId);
              if (targetIdx >= 0) {
                next.splice(targetIdx, 0, pid);
                return next;
              }
            }
            next.push(pid);
            return next;
          });
          showToast(`Na ławkę: ${shortPlayerName(player.n)}`);
          return;
        }

        // Bench full: swap with hovered row (or last bench player)
        const replaceIdx =
          targetBenchPlayerId !== null
            ? Math.max(0, currentBench.indexOf(targetBenchPlayerId))
            : currentBench.length - 1;
        const displacedId = currentBench[replaceIdx];
        const displacedName = displacedId !== undefined ? shortPlayerName(playerMapRef.current.get(displacedId)?.n || '') : '';
        setBenchIds((prev) => {
          if (prev.includes(pid)) return prev;
          const next = [...prev];
          const idx = targetBenchPlayerId !== null ? next.indexOf(targetBenchPlayerId) : next.length - 1;
          const safeIdx = idx >= 0 ? idx : next.length - 1;
          next[safeIdx] = pid;
          return next;
        });
        showToast(
          displacedName
            ? `Zamiana: ${shortPlayerName(player.n)} ↔ ${displacedName}`
            : `Na ławkę: ${shortPlayerName(player.n)}`
        );
        return;
      }

      if (from === 'bench' && targetZone === 'bench' && targetBenchPlayerId !== null && targetBenchPlayerId !== pid) {
        setBenchIds((prev) => {
          const fromIdx = prev.indexOf(pid);
          const toIdx = prev.indexOf(targetBenchPlayerId);
          if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return prev;
          const next = [...prev];
          const [moved] = next.splice(fromIdx, 1);
          next.splice(toIdx, 0, moved);
          return next;
        });
      }
    };

    window.addEventListener('touchmove', preventTouchScroll, { passive: false });
    window.addEventListener('pointermove', handleMove, { passive: false });
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('touchmove', preventTouchScroll);
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [Boolean(dragState), isIntl]);

  const startDrag = (
    e: ReactPointerEvent<HTMLButtonElement>,
    player: Player,
    from: 'bench' | 'reserves'
  ) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Some browsers reject capture on synthetic events
    }
    const hit = computeDropTarget(e.clientX, e.clientY, from);
    const initial: DragState = {
      player,
      from,
      x: e.clientX,
      y: e.clientY,
      ...hit,
    };
    dragStateRef.current = initial;
    setDragState(initial);
  };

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
    setBenchIds(buildInitialBenchIds(squad, loadedXI, preset.bench, isIntl));
    setSwapPitchMode(false);
    setActivePresetId(preset.id);
  };

  const handleSaveCurrentAsPreset = () => {
    if (!onSavePresets || presets.length >= MAX_LINEUP_PRESETS) return;
    const name = presetNameInput.trim() || `Skład ${presets.length + 1}`;
    const created = createLineupPreset(name, state, {
      xi,
      bench: benchIds,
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

  const benchSet = useMemo(
    () => new Set(benchIds.filter((id) => !xiSet.has(id) && playerMap.has(id))),
    [benchIds, xiSet, playerMap]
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
    const initB = initialBench.join(',');
    const curB = benchIds.filter((id) => !xiSet.has(id)).join(',');
    if (initB !== curB) diff++;
    return diff;
  }, [xi, initialXI, form, initialForm, style, initialStyle, initialBench, benchIds, xiSet]);

  const avgStats = useMemo(() => {
    const active = xi
      .map((id) => (id !== null ? playerMap.get(id) : undefined))
      .filter((p): p is Player => Boolean(p));
    if (active.length === 0) return { ovr: 0, fit: 0 };
    const ovr = Math.round(active.reduce((s, p) => s + getEffectiveOvr(p), 0) / active.length);
    const fit = Math.round(active.reduce((s, p) => s + p.f, 0) / active.length);
    return { ovr, fit };
  }, [xi, playerMap]);

  const benchPlayers = useMemo(() => {
    const ordered = benchIds
      .filter((id) => !xiSet.has(id))
      .map((id) => playerMap.get(id))
      .filter((p): p is Player => Boolean(p));
    return posFilter === 'ALL' ? ordered : ordered.filter((p) => p.p === posFilter);
  }, [benchIds, xiSet, playerMap, posFilter]);

  const reservePlayers = useMemo(() => {
    const out = squad.filter((p) => !xiSet.has(p.id) && !benchSet.has(p.id));
    const filtered = posFilter === 'ALL' ? out : out.filter((p) => p.p === posFilter);
    return [...filtered].sort((a, b) => {
      const aUnavail = isPlayerUnavailable(a, isIntl) ? 1 : 0;
      const bUnavail = isPlayerUnavailable(b, isIntl) ? 1 : 0;
      if (aUnavail !== bUnavail) return aUnavail - bUnavail;
      return getEffectiveOvr(b) - getEffectiveOvr(a);
    });
  }, [squad, xiSet, benchSet, posFilter, isIntl]);

  const activeBenchCount = useMemo(
    () => benchIds.filter((id) => !xiSet.has(id) && playerMap.has(id)).length,
    [benchIds, xiSet, playerMap]
  );

  const handleChangeFormation = (nextForm: FormKey) => {
    setForm(nextForm);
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
    const nextXI = isIntl ? pickBestIntlXI(squad, form) : bestXI(squad, form);
    setXI(nextXI);
    setBenchIds(buildInitialBenchIds(squad, nextXI, benchIds, isIntl));
    setSwapPitchMode(false);
  };

  const handleReplaceUnavailable = () => {
    const nextXI = buildAutoFitXI(xi, squad, form, isIntl);
    setXI(nextXI);
    setBenchIds(buildInitialBenchIds(squad, nextXI, benchIds, isIntl));
    setSwapPitchMode(false);
  };

  const handleResetInitial = () => {
    setForm(initialForm);
    setStyle(initialStyle);
    setIns(initialIns);
    setXI([...initialXI]);
    setBenchIds([...initialBench]);
    setSelectedSlot(0);
    setSwapPitchMode(false);
    setActivePresetId(null);
  };

  // Fixed: Tapping a pitch slot selects that player so the user can change anyone.
  // Swapping two starters on the pitch happens intentionally via the "Zamień na boisku" toggle.
  const handlePitchSlotTap = (slotIdx: number) => {
    if (swapPitchMode) {
      if (slotIdx === selectedSlot) {
        setSwapPitchMode(false);
        return;
      }
      setXI((prev) => {
        const next = [...prev];
        const tmp = next[selectedSlot] ?? null;
        next[selectedSlot] = next[slotIdx] ?? null;
        next[slotIdx] = tmp;
        return next;
      });
      setSelectedSlot(slotIdx);
      setSwapPitchMode(false);
      return;
    }
    setSelectedSlot(slotIdx);
  };

  const handleSubInPlayer = (player: Player) => {
    if (isPlayerUnavailable(player, isIntl)) return;
    const outgoingId = xi[selectedSlot] ?? null;
    const outgoingPlayer = outgoingId !== null ? playerMap.get(outgoingId) : undefined;
    const outgoingCanSitOnBench = outgoingId !== null && !isPlayerUnavailable(outgoingPlayer, isIntl);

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

    setBenchIds((prev) => {
      const inBenchIdx = prev.indexOf(player.id);
      const cleaned = prev.filter((id) => id !== player.id && id !== outgoingId);
      if (inBenchIdx >= 0) {
        // Put the replaced starter right where the incoming player sat on the bench
        if (outgoingCanSitOnBench && outgoingId !== null) {
          cleaned.splice(Math.min(inBenchIdx, cleaned.length), 0, outgoingId);
        }
        return cleaned.slice(0, BENCH_MAX);
      }
      // Came from reserves: put displaced starter on bench if space allows
      if (outgoingCanSitOnBench && outgoingId !== null && cleaned.length < BENCH_MAX) {
        cleaned.push(outgoingId);
      }
      return cleaned.slice(0, BENCH_MAX);
    });

    setSwapPitchMode(false);
  };

  const handleMoveBenchToReserves = (playerId: number) => {
    const p = playerMap.get(playerId);
    setBenchIds((prev) => prev.filter((id) => id !== playerId));
    if (p) showToast(`Na rezerwę: ${shortPlayerName(p.n)}`);
  };

  const handleMoveReserveToBench = (player: Player) => {
    if (isPlayerUnavailable(player, isIntl)) return;
    const isFull = benchIdsRef.current.length >= BENCH_MAX;
    const displacedId = isFull ? benchIdsRef.current[benchIdsRef.current.length - 1] : undefined;
    const displaced = displacedId !== undefined ? playerMap.get(displacedId) : undefined;
    setBenchIds((prev) => {
      if (prev.includes(player.id)) return prev;
      if (prev.length < BENCH_MAX) return [...prev, player.id];
      const next = [...prev];
      next[next.length - 1] = player.id;
      return next;
    });
    if (isFull && displaced) {
      showToast(`Zamiana: ${shortPlayerName(player.n)} ↔ ${shortPlayerName(displaced.n)}`);
    } else {
      showToast(`Na ławkę: ${shortPlayerName(player.n)}`);
    }
  };

  const handleConfirm = () => {
    const cleanBench = benchIds
      .filter((id) => !xiSet.has(id) && playerMap.has(id))
      .slice(0, BENCH_MAX);
    onConfirm({
      xi,
      form,
      style,
      ins,
      bench: cleanBench,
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
          <span className="hidden sm:inline text-[#8f9db2]">
            Ławka: <strong className="text-sky-300">{activeBenchCount}/{BENCH_MAX}</strong>
          </span>
        </div>
        {unavailableInXICount > 0 ? (
          <span className="inline-flex items-center gap-1 text-red-300 font-semibold">
            <AlertTriangle size={12} />
            {unavailableInXICount} niedost. w XI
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

  const renderPlayerRow = (p: Player, section: 'bench' | 'reserves') => {
    const unavail = isPlayerUnavailable(p, isIntl);
    const effOvr = getEffectiveOvr(p);
    const pen = getDetailedPositionPenalty(p, selectedSlotPos);
    const detPos = getPrimaryDetailedPos(p);
    const isDragged = dragState?.player.id === p.id;
    const isBenchDropHighlight =
      section === 'bench' &&
      dragState &&
      !dragState.overQuickDrop &&
      dragState.targetZone === 'bench' &&
      dragState.targetBenchPlayerId === p.id &&
      dragState.player.id !== p.id;

    return (
      <div
        key={p.id}
        ref={
          section === 'bench'
            ? (el) => {
                if (el) benchRowRefs.current.set(p.id, el);
                else benchRowRefs.current.delete(p.id);
              }
            : undefined
        }
        className={`flex items-center gap-1.5 pr-2 transition-all ${
          isDragged
            ? 'opacity-35 bg-white/5'
            : isBenchDropHighlight
              ? 'bg-[#A3E635]/15 ring-1 ring-inset ring-[#A3E635]/70'
              : unavail
                ? 'bg-red-950/15'
                : 'hover:bg-white/5'
        }`}
      >
        {/* Drag handle (pointer events work smoothly on iOS/Android touch & desktop mouse) */}
        {(!unavail || section === 'bench') ? (
          <button
            type="button"
            aria-label={`Przeciągnij ${p.n}`}
            title={
              section === 'bench'
                ? 'Przytrzymaj i przeciągnij palcem na rezerwę lub zmień kolejność'
                : 'Przytrzymaj i przeciągnij palcem na ławkę'
            }
            onPointerDown={(e) => startDrag(e, p, section)}
            className="w-8 h-12 shrink-0 grid place-items-center text-[#7888a0] hover:text-[#A3E635] active:text-[#A3E635] touch-none select-none cursor-grab active:cursor-grabbing"
          >
            <GripVertical size={17} />
          </button>
        ) : (
          <div className="w-8 shrink-0" />
        )}

        {/* Main tap area: immediately sub into the selected XI slot */}
        <button
          type="button"
          disabled={unavail}
          onClick={() => handleSubInPlayer(p)}
          className={`flex-1 min-w-0 py-2 flex items-center gap-2 text-left transition-colors ${
            unavail
              ? 'opacity-55 cursor-not-allowed'
              : 'active:bg-[#A3E635]/10 rounded-lg'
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
                {p.f}%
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

        {/* Quick 1-tap button between bench & reserves (visible on mobile & desktop) */}
        {section === 'bench' ? (
          <button
            type="button"
            title="Przenieś na rezerwę"
            aria-label={`Przenieś ${p.n} na rezerwę`}
            onClick={() => handleMoveBenchToReserves(p.id)}
            className="h-8 px-2 rounded-lg bg-amber-500/12 hover:bg-amber-500/25 border border-amber-400/35 text-[10.5px] font-bold text-amber-200 inline-flex items-center gap-0.5 shrink-0 transition-colors active:scale-95"
          >
            <ArrowDown size={11} />
            <span>Rez</span>
          </button>
        ) : !unavail ? (
          <button
            type="button"
            title={activeBenchCount >= BENCH_MAX ? 'Zamień miejsce na ławce' : 'Daj na ławkę'}
            aria-label={`Daj ${p.n} na ławkę`}
            onClick={() => handleMoveReserveToBench(p)}
            className="h-8 px-2 rounded-lg bg-sky-500/14 hover:bg-sky-500/28 border border-sky-400/40 text-[10.5px] font-bold text-sky-300 inline-flex items-center gap-0.5 shrink-0 transition-colors active:scale-95"
          >
            <ArrowUp size={11} />
            <span>Ław</span>
          </button>
        ) : null}
      </div>
    );
  };

  const dragGhost =
    dragState && typeof document !== 'undefined'
      ? createPortal(
          <div
            className="fixed z-[120] pointer-events-none -translate-x-1/2 -translate-y-1/2"
            style={{
              left: `${dragState.x}px`,
              top: `${dragState.y - 18}px`,
            }}
          >
            <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[#0A0D12]/95 border-2 border-[#A3E635] shadow-[0_12px_32px_rgba(0,0,0,0.65)] min-w-[190px]">
              <span
                className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold border ${getPosLineBadgeClass(
                  dragState.player
                )}`}
              >
                {DETAILED_POS_SHORT[getPrimaryDetailedPos(dragState.player)]}
              </span>
              <span className="text-xs font-bold text-[#f4f7f5] truncate max-w-[130px]">
                {dragState.player.n}
              </span>
              <span
                className={`ml-auto w-7 h-7 rounded-full border grid place-items-center text-[11px] font-black tabular-nums ${getOvrCircleClass(
                  getEffectiveOvr(dragState.player)
                )}`}
              >
                {getEffectiveOvr(dragState.player)}
              </span>
            </div>
          </div>,
          document.body
        )
      : null;

  const quickDropBar =
    dragState && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={quickDropRef}
            className={`fixed left-1/2 -translate-x-1/2 z-[115] w-[calc(100%-2rem)] max-w-md rounded-2xl border-2 px-4 py-3.5 text-center font-bold text-xs sm:text-sm shadow-[0_12px_36px_rgba(0,0,0,0.75)] transition-all pointer-events-none flex items-center justify-center gap-2 ${
              dragState.from === 'bench'
                ? dragState.overQuickDrop
                  ? 'bottom-24 bg-amber-400 text-[#0A0D12] border-amber-200 scale-[1.03]'
                  : 'bottom-24 bg-[#1c180f]/95 text-amber-200 border-amber-400/80'
                : dragState.overQuickDrop
                  ? 'top-20 bg-[#A3E635] text-[#0A0D12] border-lime-200 scale-[1.03]'
                  : 'top-20 bg-[#101c15]/95 text-[#d9f99d] border-[#A3E635]/80'
            }`}
          >
            {dragState.from === 'bench' ? (
              <>
                <ArrowDown size={16} strokeWidth={2.6} />
                <span>Upuść tutaj, aby przenieść na REZERWĘ</span>
              </>
            ) : (
              <>
                <ArrowUp size={16} strokeWidth={2.6} />
                <span>
                  {activeBenchCount >= BENCH_MAX
                    ? 'Upuść tutaj, aby ZAMIENIĆ na ławce'
                    : 'Upuść tutaj, aby dać na ŁAWKĘ'}
                </span>
              </>
            )}
          </div>,
          document.body
        )
      : null;

  const toastBanner =
    moveToast && typeof document !== 'undefined'
      ? createPortal(
          <div className="fixed left-1/2 -translate-x-1/2 bottom-24 z-[116] px-4 py-2 rounded-full bg-[#0A0D12]/95 border border-[#A3E635]/60 text-[#f4f7f5] text-xs font-bold shadow-xl pointer-events-none flex items-center gap-1.5">
            <Check size={14} className="text-[#A3E635]" strokeWidth={2.8} />
            <span>{moveToast}</span>
          </div>,
          document.body
        )
      : null;

  return (
    <>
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
        <div className="space-y-3.5 pb-2">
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
                            ? swapPitchMode
                              ? 'bg-amber-400/25 ring-2 ring-amber-400 scale-[1.04]'
                              : 'bg-[#A3E635]/20 ring-2 ring-[#A3E635] scale-[1.03]'
                            : swapPitchMode
                              ? 'ring-1 ring-white/30 bg-white/5 hover:bg-amber-400/15'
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

          {/* Selected Slot Control + Swap Toggle + Position Filter */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap text-[11px] sm:text-xs text-[#a9b4c4]">
                <span>Wybrany:</span>
                <span
                  className={`px-1.5 py-0.5 rounded font-black text-[10px] ${
                    swapPitchMode
                      ? 'bg-amber-400 text-[#0A0D12]'
                      : 'bg-[#A3E635] text-[#0A0D12]'
                  }`}
                >
                  {DETAILED_POS_SHORT[selectedSlotPos]}
                </span>
                <span className="text-[#f4f7f5] font-semibold">
                  {selectedSlotPlayer ? shortPlayerName(selectedSlotPlayer.n) : 'Wolny'}
                </span>
                <button
                  type="button"
                  onClick={() => setSwapPitchMode((prev) => !prev)}
                  className={`h-6 px-2 rounded-lg text-[10px] font-bold border inline-flex items-center gap-1 transition-colors ${
                    swapPitchMode
                      ? 'bg-amber-400 text-[#0A0D12] border-amber-300'
                      : 'bg-[#1a2230] text-[#d7e0ec] border-white/15 hover:border-amber-400/55 hover:text-amber-200'
                  }`}
                >
                  <ArrowLeftRight size={10} />
                  {swapPitchMode ? 'Dotknij 2. na boisku' : 'Zamień na boisku'}
                </button>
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

            {/* Bench Drop Zone */}
            <div
              ref={benchZoneRef}
              className={`rounded-2xl border overflow-hidden transition-all ${
                dragState?.targetZone === 'bench' && dragState.from === 'reserves'
                  ? 'bg-[#0f1c16] border-[#A3E635] ring-2 ring-[#A3E635]/45'
                  : 'bg-[#0f1622] border-sky-400/25'
              }`}
            >
              <div className="px-3 py-2 bg-[#0A0D12]/80 border-b border-white/10 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
                    Ławka rezerwowych ({activeBenchCount}/{BENCH_MAX})
                  </span>
                </div>
                <span className="text-[10px] text-[#7f90a8]">
                  {dragState?.targetZone === 'bench' && dragState.from === 'reserves'
                    ? activeBenchCount >= BENCH_MAX
                      ? 'Upuść, aby zamienić na ławce'
                      : 'Upuść tutaj → na ławkę'
                    : 'Chwyć ≡ i przeciągnij palcem'}
                </span>
              </div>

              <div className="divide-y divide-white/8">
                {benchPlayers.length === 0 ? (
                  <div className="px-4 py-5 text-center text-xs text-[#8f9db2]">
                    {dragState?.from === 'reserves'
                      ? 'Upuść zawodnika tutaj, aby dodać go na ławkę.'
                      : 'Brak zawodników na ławce. Przeciągnij kogoś z rezerwy poniżej.'}
                  </div>
                ) : (
                  benchPlayers.map((p) => renderPlayerRow(p, 'bench'))
                )}
              </div>
            </div>

            {/* Reserves Drop Zone */}
            <div
              ref={reservesZoneRef}
              className={`rounded-2xl border overflow-hidden transition-all ${
                dragState?.targetZone === 'reserves' && dragState.from === 'bench'
                  ? 'bg-[#1f1a10] border-amber-400 ring-2 ring-amber-400/45'
                  : 'bg-[#131822] border-white/10'
              }`}
            >
              <div className="px-3 py-2 bg-[#0A0D12]/80 border-b border-white/10 flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#9ca8ba]">
                  Rezerwy / poza kadrą ({reservePlayers.length})
                </span>
                <span className="text-[10px] text-[#7f90a8]">
                  {dragState?.targetZone === 'reserves' && dragState.from === 'bench'
                    ? 'Upuść tutaj → na rezerwę'
                    : 'Dotknij, aby wstawić do XI'}
                </span>
              </div>

              <div className="divide-y divide-white/8">
                {reservePlayers.length === 0 ? (
                  <div className="px-4 py-5 text-center text-xs text-[#8f9db2]">
                    {dragState?.from === 'bench'
                      ? 'Upuść zawodnika tutaj, aby przenieść go na rezerwę.'
                      : 'Wszyscy zawodnicy są w XI lub na ławce.'}
                  </div>
                ) : (
                  reservePlayers.map((p) => renderPlayerRow(p, 'reserves'))
                )}
              </div>
            </div>
          </div>
        </div>
      </BottomSheet>
      {quickDropBar}
      {dragGhost}
      {toastBanner}
    </>
  );
}
