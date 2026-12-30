import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MouseEvent as ReactMouseEvent, TouchEvent as ReactTouchEvent } from 'react';
import {
  Activity,
  ArrowLeftRight,
  Crown,
  Flame,
  Hash,
  MoveRight,
  Play,
  Route,
  Save,
  Shield,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Users,
  Zap,
} from 'lucide-react';
import {
  CLUBS,
  DEFAULT_LINE_INSTR,
  FORM_ROWS,
  POS_LABEL,
  PRESETS,
  ROLES,
  ROLE_DESC,
  SET_PIECE_LABELS,
  TACKLE_LABELS,
  TACTIC_SLIDERS,
  formatMoney,
  getSlots,
  playerValue,
  setPlayerNumber,
  shortPlayerName,
} from '../game/data';
import {
  BENCH_MAX,
  bestXI,
  fitBench,
  getFixtures,
  posPenalty,
  setPieceSkill,
  sortedTableIds,
  totalRounds,
} from '../game/engine';
import { getNation, getNextIntlOpponent } from '../game/nations';
import { getPlayerPlayStyle } from '../game/playstyles';
import {
  cancelPositionTraining,
  getDetailedPositionPenalty,
  getSlotDetailedPosition,
  startPositionTraining,
} from '../game/positions';
import {
  ATTACK_FOCUS_OPTS,
  DEF_LINE_OPTS,
  IN_POSSESSION_OPTS,
  OUT_OF_POSSESSION_OPTS,
  PASSING_STYLE_OPTS,
  PRESS_LEVEL_OPTS,
  clampPitchCoord,
  detectFormationName,
  detectRoleFromCoords,
  getAttackFocusMeta,
  getDefaultCoordsForFormation,
  getDefLineMeta,
  getInPossessionMeta,
  getInstructionBadgeText,
  getOutOfPossessionMeta,
  getPassingStyleMeta,
  getPlayerInstructions,
  getPressLevelMeta,
  getRoleFit,
  validateFreeformLineup,
} from '../game/tactics';
import {
  SQUAD_ROLE_LABEL,
  exerciseLoanBuyOption,
  togglePlayerListing,
} from '../game/transfers';
import type {
  CareerState,
  CustomTacticPreset,
  FormKey,
  LineInstructions,
  OutOfPossessionTactic,
  PitchCoord,
  Player,
  PlayerInstructionId,
  Position,
  PresetStyle,
  SellDemand,
  SetPieceKey,
  TackleMode,
} from '../game/types';
import { BottomSheet } from './BottomSheet';
import { ClubBadge } from './ClubBadge';
import { MiniPitchCard } from './MiniPitchCard';
import { MomentumBadge } from './MomentumBadge';
import { PlayerCard } from './PlayerCard';
import { PlayerDetailSheet } from './PlayerDetailSheet';
import { SellNegotiationModal } from './SellNegotiationModal';

interface SquadViewProps {
  state: CareerState;
  onChange: (next: CareerState) => void;
  onSell: (p: Player, demand: SellDemand) => void;
  windowOpen: boolean;
  onStartMatch?: (fx: [string, string]) => void;
  onStartIntlMatch?: () => void;
}

interface ActiveDrag {
  playerId: number;
  source: 'pitch' | 'bench' | 'reserve';
  sourceSlot?: number;
  x: number;
  y: number;
  startX: number;
  startY: number;
  moved: boolean;
}

type PressingTier = 'high' | 'balanced' | 'low';

const PRESSING_TIERS: Array<{
  id: PressingTier;
  label: string;
  desc: string;
  pressVal: number;
  outTactic: OutOfPossessionTactic;
}> = [
  {
    id: 'high',
    label: 'Intensywny',
    desc: 'Wysoki doskok i gegenpressing po stracie. Szybki odbiór, wyższe zmęczenie.',
    pressVal: 5,
    outTactic: 'gegenpress',
  },
  {
    id: 'balanced',
    label: 'Zrównoważony',
    desc: 'Średni blok w centrum i kontrola półprzestrzeni przez cały mecz.',
    pressVal: 3,
    outTactic: 'midblock',
  },
  {
    id: 'low',
    label: 'Niski',
    desc: 'Głęboka kompaktowa obrona pod polem karnym i oszczędzanie sił na kontry.',
    pressVal: 1,
    outTactic: 'lowblock',
  },
];

function PresetJerseyIcon({
  primary,
  secondary,
  stripe,
  active,
}: {
  primary: string;
  secondary: string;
  stripe: string;
  active: boolean;
}) {
  return (
    <svg viewBox="0 0 36 32" className="w-6 h-5 shrink-0" aria-hidden="true">
      <path
        d="M11 3 L14.5 3 C15.2 5.2 20.8 5.2 21.5 3 L25 3 L33 9.5 L29.5 15.5 L26 13.5 L26 29 L10 29 L10 13.5 L6.5 15.5 L3 9.5 Z"
        fill={primary}
        stroke={active ? '#A3E635' : secondary}
        strokeWidth={active ? '2' : '1.4'}
        strokeLinejoin="round"
      />
      <path d="M14.5 3 C15.5 6 20.5 6 21.5 3" fill="none" stroke={stripe} strokeWidth="1.6" />
      <rect x="12" y="13" width="12" height="3.2" rx="1" fill={stripe} opacity="0.85" />
    </svg>
  );
}

export function SquadView({
  state,
  onChange,
  onSell,
  windowOpen,
  onStartMatch,
  onStartIntlMatch,
}: SquadViewProps) {
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [showTacticsSheet, setShowTacticsSheet] = useState(false);
  const [tacticTab, setTacticTab] = useState<
    'all' | 'advanced' | 'sliders' | 'phases' | 'setpieces'
  >('all');
  const [showCaptainSheet, setShowCaptainSheet] = useState(false);
  const [showPressSheet, setShowPressSheet] = useState(false);
  const [showFormSheet, setShowFormSheet] = useState(false);
  const [viewMode, setViewMode] = useState<'ovr' | 'condition'>('ovr');
  const [showMovement, setShowMovement] = useState(true);
  const [showPassing, setShowPassing] = useState(false);
  const [previewPlayer, setPreviewPlayer] = useState<Player | null>(null);
  const [previewInitialTab, setPreviewInitialTab] = useState<'profile' | 'instructions'>('profile');
  const [sellTarget, setSellTarget] = useState<Player | null>(null);
  const [numEditPlayer, setNumEditPlayer] = useState<Player | null>(null);
  const [posFilter, setPosFilter] = useState<'ALL' | Position>('ALL');
  const [sortBy, setSortBy] = useState<'pos' | 'ovr' | 'fit' | 'age' | 'val'>('pos');
  const [listScope, setListScope] = useState<'reserves' | 'all'>('reserves');
  const [drag, setDrag] = useState<ActiveDrag | null>(null);
  const [dragCoord, setDragCoord] = useState<{ slot: number; x: number; y: number } | null>(null);
  const [hoverSlot, setHoverSlot] = useState<number | null>(null);
  const [hoverBenchId, setHoverBenchId] = useState<number | null>(null);
  const [hoverReserveId, setHoverReserveId] = useState<number | null>(null);
  const [presetSaveOpen, setPresetSaveOpen] = useState(false);
  const [presetNameInput, setPresetNameInput] = useState('');
  const [tacticNotice, setTacticNotice] = useState<string | null>(null);

  const pitchRef = useRef<HTMLDivElement | null>(null);
  const benchZoneRef = useRef<HTMLDivElement | null>(null);
  const reserveZoneRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<ActiveDrag | null>(null);
  dragRef.current = drag;
  const dragCoordRef = useRef<{ slot: number; x: number; y: number } | null>(null);
  dragCoordRef.current = dragCoord;
  const hoverSlotRef = useRef<number | null>(null);
  hoverSlotRef.current = hoverSlot;
  const hoverBenchIdRef = useRef<number | null>(null);
  hoverBenchIdRef.current = hoverBenchId;
  const hoverReserveIdRef = useRef<number | null>(null);
  hoverReserveIdRef.current = hoverReserveId;
  const justDraggedRef = useRef(false);

  const isNational = state.mode === 'national';
  const rawClub = CLUBS[state.club];
  const natDef = isNational && state.intl ? getNation(state.intl.nationCode) : null;
  const club = rawClub || {
    primary: natDef?.color1 || '#dc2626',
    secondary: natDef?.color2 || '#111827',
    stripe: '#A3E635',
  };
  const squad = state.squads[state.club] || [];
  const slots = getSlots(state.form);
  const rowPattern = FORM_ROWS[state.form] || FORM_ROWS['4-3-3'] || 'OOOO,PPP,NNN';
  const rows = rowPattern.split(',');
  const lineInstr = state.lineInstr || DEFAULT_LINE_INSTR;
  const tackleMode: TackleMode = state.tackle || 'normal';
  const offsideTrap = Boolean(state.offsideTrap);

  const benchIds = useMemo(() => fitBench(state), [state]);
  const benchPlayers = useMemo(
    () =>
      benchIds
        .map((id) => squad.find((p) => p.id === id))
        .filter((p): p is Player => Boolean(p)),
    [benchIds, squad]
  );
  const xiSet = useMemo(
    () => new Set(state.xi.filter((id): id is number => id !== null)),
    [state.xi]
  );
  const benchSet = useMemo(() => new Set(benchIds), [benchIds]);

  // Split matchday bench (first 9) and extra reserves cleanly
  const extraReservePlayers = useMemo(
    () =>
      squad
        .filter((p) => !xiSet.has(p.id) && !benchSet.has(p.id) && !p.loanBackTo)
        .sort((a, b) => {
          const aReady = !a.inj && !a.susp ? 1 : 0;
          const bReady = !b.inj && !b.susp ? 1 : 0;
          if (aReady !== bReady) return bReady - aReady;
          return b.o - a.o;
        }),
    [squad, xiSet, benchSet]
  );
  const benchGridPlayers = useMemo(() => benchPlayers.slice(0, 9), [benchPlayers]);
  const overflowReservePlayers = useMemo(
    () => [...benchPlayers.slice(9), ...extraReservePlayers].slice(0, 10),
    [benchPlayers, extraReservePlayers]
  );

  const isFreeform = state.tacticMode === 'freeform';
  const activeCustomCoords = useMemo(
    () => state.customCoords || getDefaultCoordsForFormation(state.form),
    [state.customCoords, state.form]
  );
  const customPresets = useMemo(
    () => (Array.isArray(state.customPresets) ? state.customPresets.slice(0, 3) : []),
    [state.customPresets]
  );
  const freeformName = useMemo(
    () => detectFormationName(activeCustomCoords),
    [activeCustomCoords]
  );

  // Horizontal pitch coordinates: GK on the left (x ≈ 8%), Attack on the right (x ≈ 86%)
  const pitchDots = useMemo(() => {
    const cols = ['B', ...rows];
    const totalCols = cols.length;
    let idx = 0;
    return cols.flatMap((row, ci) =>
      row.split('').map((pos, k) => {
        const i = idx++;
        const defaultX =
          ci === 0 ? 7.5 : 23.5 + ((ci - 1) * 63.5) / Math.max(1, totalCols - 2);
        const defaultY =
          row.length === 1
            ? 50
            : row.length === 2
              ? 30 + k * 40
              : row.length === 3
                ? 20 + k * 30
                : row.length === 4
                  ? 12.5 + k * 25
                  : 10.5 + (k * 79) / Math.max(1, row.length - 1);
        const cc = isFreeform ? activeCustomCoords[i] : undefined;
        const clamped = cc ? clampPitchCoord(cc, i === 0) : null;
        const liveDrag = isFreeform && dragCoord?.slot === i ? dragCoord : null;
        const x = liveDrag ? liveDrag.x : clamped ? clamped.x : defaultX;
        const y = liveDrag ? liveDrag.y : clamped ? clamped.y : defaultY;
        const detected = isFreeform ? detectRoleFromCoords(x, y, i === 0) : null;
        return {
          pos: (detected ? detected.basePos : pos) as Position,
          slotPos: pos as Position,
          i,
          colIdx: ci,
          x,
          y,
          roleCode: detected?.code,
          roleLabel: detected?.label,
        };
      })
    );
  }, [rows, isFreeform, activeCustomCoords, dragCoord]);

  const showTacticNotice = useCallback((msg: string) => {
    setTacticNotice(msg);
    window.setTimeout(() => {
      setTacticNotice((cur) => (cur === msg ? null : cur));
    }, 2800);
  }, []);

  const updatePlayerInstructions = useCallback(
    (playerId: number, ids: PlayerInstructionId[]) => {
      const nextMap = { ...(state.playerInstructions || {}) };
      if (ids.length === 0) {
        delete nextMap[playerId];
      } else {
        nextMap[playerId] = ids.slice(0, 2);
      }
      onChange({ ...state, playerInstructions: nextMap });
    },
    [state, onChange]
  );

  const switchTacticMode = (mode: 'fixed' | 'freeform') => {
    if (mode === 'freeform') {
      const coords = state.customCoords || getDefaultCoordsForFormation(state.form);
      onChange({ ...state, tacticMode: 'freeform', customCoords: coords });
    } else {
      onChange({ ...state, tacticMode: 'fixed' });
    }
    setSelectedSlot(null);
  };

  const handleSavePreset = () => {
    const coords: Record<number, PitchCoord> = {};
    for (let i = 0; i < 11; i++) {
      coords[i] = clampPitchCoord(activeCustomCoords[i] || { x: 50, y: 50 }, i === 0);
    }
    const validation = validateFreeformLineup(state.xi, coords);
    if (!validation.ok) {
      showTacticNotice(validation.reason || 'Nieprawidłowe ustawienie.');
      return;
    }
    const cleanName = presetNameInput.trim() || freeformName;
    const newPreset: CustomTacticPreset = {
      id: `preset_${Date.now()}`,
      name: cleanName.slice(0, 22),
      formName: detectFormationName(coords),
      coords,
      xi: [...state.xi],
    };
    const nextPresets = [...customPresets, newPreset].slice(-3);
    onChange({
      ...state,
      tacticMode: 'freeform',
      customCoords: coords,
      customPresets: nextPresets,
    });
    setPresetNameInput('');
    setPresetSaveOpen(false);
    showTacticNotice(`Zapisano preset „${newPreset.name}” (${newPreset.formName})`);
  };

  const handleLoadPreset = (preset: CustomTacticPreset) => {
    const nextState: CareerState = {
      ...state,
      tacticMode: 'freeform',
      customCoords: preset.coords,
    };
    onChange(nextState);
    setSelectedSlot(null);
    showTacticNotice(`Wczytano „${preset.name}” (${preset.formName})`);
  };

  const handleDeletePreset = (id: string) => {
    onChange({
      ...state,
      customPresets: customPresets.filter((p) => p.id !== id),
    });
  };

  const movementArrows = useMemo(() => {
    if (!showMovement) return [];
    const totalCols = rows.length + 1;
    return pitchDots
      .map((d) => {
        const p = squad.find((x) => x.id === state.xi[d.i]);
        if (!p) return null;
        const role = state.roles[d.i] || ROLES[d.pos][0];
        let dx = 0;
        let dy = 0;

        if (d.pos === 'B') {
          dx = role === 'Bramkarz-Libero' ? 6 : 3;
        } else if (d.pos === 'O') {
          if (role === 'Boczny obrońca wahadłowy' || lineInstr.def === 'join') {
            dx = 10;
            dy = d.y < 38 ? -3 : d.y > 62 ? 3 : 0;
          } else if (role === 'Odwrócony boczny obrońca') {
            dx = 7;
            dy = d.y < 50 ? 8 : -8;
          } else if (role === 'Stoper wyprowadzający piłkę') {
            dx = 6;
          } else {
            dx = 2.5;
          }
        } else if (d.pos === 'P') {
          if (role === 'Defensywny pomocnik' || role === 'Głęboko cofnięty rozgrywający') {
            dx = lineInstr.mid === 'free' ? 6 : 3.5;
          } else if (role === 'Box-to-Box') {
            dx = 10.5;
          } else if (role === 'Rozgrywający') {
            dx = 8;
            dy = d.y < 42 ? 4 : d.y > 58 ? -4 : 0;
          } else {
            dx = lineInstr.mid === 'free' ? 8.5 : 6;
          }
        } else {
          if (role === 'Fałszywa 9' || lineInstr.att === 'drop') {
            dx = -7.5;
          } else if (role === 'Schodzący napastnik') {
            dx = 8.5;
            dy = d.y < 42 ? 10 : d.y > 58 ? -10 : 0;
          } else {
            dx = d.colIdx >= totalCols - 1 ? 8.5 : 10;
          }
        }

        return {
          id: d.i,
          x1: d.x,
          y1: d.y,
          x2: Math.max(4, Math.min(95, d.x + dx)),
          y2: Math.max(6, Math.min(94, d.y + dy)),
          color: dx < 0 ? '#38bdf8' : '#A3E635',
        };
      })
      .filter((a): a is NonNullable<typeof a> => Boolean(a));
  }, [showMovement, pitchDots, squad, state.xi, state.roles, lineInstr, rows.length]);

  const passingLanes = useMemo(() => {
    if (!showPassing) return [];
    const lines: Array<{
      key: string;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      highlight: boolean;
    }> = [];
    const wingBias = state.ins[3] >= 4 || state.inPossession === 'wide';
    const centerBias = state.ins[3] <= 2 || state.inPossession === 'wall';

    for (let c = 0; c < rows.length; c++) {
      const colA = pitchDots.filter((d) => d.colIdx === c);
      const colB = pitchDots.filter((d) => d.colIdx === c + 1);
      colA.forEach((a) => {
        const sortedB = [...colB].sort(
          (u, v) => Math.abs(u.y - a.y) - Math.abs(v.y - a.y)
        );
        sortedB.slice(0, 2).forEach((b) => {
          const isWideLane = b.y < 32 || b.y > 68 || a.y < 32 || a.y > 68;
          const highlight =
            (wingBias && isWideLane) || (centerBias && !isWideLane);
          lines.push({
            key: `${a.i}-${b.i}`,
            x1: a.x,
            y1: a.y,
            x2: b.x,
            y2: b.y,
            highlight,
          });
        });
      });
    }
    return lines;
  }, [showPassing, pitchDots, rows.length, state.ins, state.inPossession]);

  const captainPlayer = useMemo(() => {
    if (state.sp.cap) {
      const found = squad.find((p) => p.id === state.sp.cap);
      if (found) return found;
    }
    return [...squad].sort((a, b) => setPieceSkill(b, 'cap') - setPieceSkill(a, 'cap'))[0];
  }, [squad, state.sp.cap]);

  const pressingTier: PressingTier = useMemo(() => {
    if (state.ins[1] >= 4 || state.outOfPossession === 'gegenpress') return 'high';
    if (state.ins[1] <= 2 || state.outOfPossession === 'lowblock') return 'low';
    return 'balanced';
  }, [state.ins, state.outOfPossession]);

  const activePressMeta =
    PRESSING_TIERS.find((t) => t.id === pressingTier) || PRESSING_TIERS[1];

  const currentPlayer =
    selectedSlot !== null
      ? squad.find((p) => p.id === state.xi[selectedSlot])
      : undefined;

  const handleDotClick = (slotIdx: number) => {
    if (justDraggedRef.current) return;
    if (selectedSlot === null) {
      setSelectedSlot(slotIdx);
      return;
    }
    if (selectedSlot === slotIdx) {
      setSelectedSlot(null);
      return;
    }
    const xi = [...state.xi];
    const tmp = xi[selectedSlot];
    xi[selectedSlot] = xi[slotIdx];
    xi[slotIdx] = tmp;
    onChange({ ...state, xi });
    setSelectedSlot(null);
  };

  const assignPlayerToSlot = useCallback(
    (playerId: number, slotIdx: number | null = selectedSlot) => {
      if (slotIdx === null) return;
      const xi = [...state.xi];
      const replacedId = xi[slotIdx];
      if (replacedId === playerId) {
        setSelectedSlot(null);
        return;
      }
      const existingIdx = xi.indexOf(playerId);
      const nextBench = [...benchIds];

      if (existingIdx >= 0) {
        xi[existingIdx] = replacedId;
      } else {
        const bIdx = nextBench.indexOf(playerId);
        if (bIdx >= 0 && replacedId !== null) {
          nextBench[bIdx] = replacedId;
        } else if (bIdx >= 0) {
          nextBench.splice(bIdx, 1);
        }
      }
      xi[slotIdx] = playerId;
      const updated: CareerState = { ...state, xi, bench: nextBench };
      onChange({ ...updated, bench: fitBench(updated) });
      setSelectedSlot(null);
    },
    [selectedSlot, state, benchIds, onChange]
  );

  const findSlotAtPoint = useCallback((clientX: number, clientY: number): number | null => {
    const pitch = pitchRef.current;
    if (!pitch) return null;
    const pr = pitch.getBoundingClientRect();
    if (
      clientX < pr.left - 24 ||
      clientX > pr.right + 24 ||
      clientY < pr.top - 24 ||
      clientY > pr.bottom + 24
    ) {
      return null;
    }
    const nodes = pitch.querySelectorAll<HTMLElement>('[data-pitch-slot]');
    let bestSlot: number | null = null;
    let bestDist = Infinity;
    nodes.forEach((el) => {
      const idx = Number(el.dataset.pitchSlot);
      if (!Number.isInteger(idx)) return;
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const d = Math.hypot(clientX - cx, clientY - cy);
      if (d < bestDist && d <= 84) {
        bestDist = d;
        bestSlot = idx;
      }
    });
    return bestSlot;
  }, []);

  const findCardPlayerIdAtPoint = useCallback(
    (container: HTMLElement | null, attrName: string, dataKey: string, clientX: number, clientY: number): number | null => {
      if (!container) return null;
      const cr = container.getBoundingClientRect();
      if (
        clientX < cr.left - 16 ||
        clientX > cr.right + 16 ||
        clientY < cr.top - 16 ||
        clientY > cr.bottom + 16
      ) {
        return null;
      }
      const nodes = container.querySelectorAll<HTMLElement>(`[${attrName}]`);
      let bestId: number | null = null;
      let bestDist = Infinity;
      nodes.forEach((el) => {
        const pid = Number(el.dataset[dataKey]);
        if (!Number.isFinite(pid)) return;
        const r = el.getBoundingClientRect();
        if (
          clientX >= r.left - 6 &&
          clientX <= r.right + 6 &&
          clientY >= r.top - 6 &&
          clientY <= r.bottom + 6
        ) {
          const cx = r.left + r.width / 2;
          const cy = r.top + r.height / 2;
          const d = Math.hypot(clientX - cx, clientY - cy);
          if (d < bestDist) {
            bestDist = d;
            bestId = pid;
          }
        }
      });
      return bestId;
    },
    []
  );

  const beginDrag = useCallback(
    (
      clientX: number,
      clientY: number,
      playerId: number,
      source: ActiveDrag['source'],
      sourceSlot?: number
    ) => {
      const next: ActiveDrag = {
        playerId,
        source,
        sourceSlot,
        x: clientX,
        y: clientY,
        startX: clientX,
        startY: clientY,
        moved: false,
      };
      dragRef.current = next;
      setDrag(next);
      const slot = findSlotAtPoint(clientX, clientY);
      hoverSlotRef.current = slot;
      setHoverSlot(slot);
    },
    [findSlotAtPoint]
  );

  const handleTouchStartDrag = useCallback(
    (
      e: ReactTouchEvent,
      playerId: number,
      source: ActiveDrag['source'],
      sourceSlot?: number
    ) => {
      const t = e.touches[0];
      if (!t) return;
      beginDrag(t.clientX, t.clientY, playerId, source, sourceSlot);
    },
    [beginDrag]
  );

  const handleMouseDownDrag = useCallback(
    (
      e: ReactMouseEvent,
      playerId: number,
      source: ActiveDrag['source'],
      sourceSlot?: number
    ) => {
      if (e.button !== 0) return;
      beginDrag(e.clientX, e.clientY, playerId, source, sourceSlot);
    },
    [beginDrag]
  );

  useEffect(() => {
    if (!drag) return;

    let rafScroll = 0;
    const stepAutoScroll = () => {
      const d = dragRef.current;
      if (!d || !d.moved) return;
      const topZone = 90;
      const botZone = window.innerHeight - 60;
      if (d.y < topZone && window.scrollY > 0) {
        window.scrollBy(0, -Math.max(5, Math.round((topZone - d.y) * 0.28)));
        const slot = findSlotAtPoint(d.x, d.y);
        const bId = slot === null ? findCardPlayerIdAtPoint(benchZoneRef.current, 'data-bench-player-id', 'benchPlayerId', d.x, d.y) : null;
        const rId = slot === null && bId === null ? findCardPlayerIdAtPoint(reserveZoneRef.current, 'data-reserve-player-id', 'reservePlayerId', d.x, d.y) : null;
        hoverSlotRef.current = slot;
        setHoverSlot(slot);
        hoverBenchIdRef.current = bId;
        setHoverBenchId(bId);
        hoverReserveIdRef.current = rId;
        setHoverReserveId(rId);
        rafScroll = window.requestAnimationFrame(stepAutoScroll);
      } else if (d.y > botZone) {
        window.scrollBy(0, Math.max(4, Math.round((d.y - botZone) * 0.2)));
        const slot = findSlotAtPoint(d.x, d.y);
        const bId = slot === null ? findCardPlayerIdAtPoint(benchZoneRef.current, 'data-bench-player-id', 'benchPlayerId', d.x, d.y) : null;
        const rId = slot === null && bId === null ? findCardPlayerIdAtPoint(reserveZoneRef.current, 'data-reserve-player-id', 'reservePlayerId', d.x, d.y) : null;
        hoverSlotRef.current = slot;
        setHoverSlot(slot);
        hoverBenchIdRef.current = bId;
        setHoverBenchId(bId);
        hoverReserveIdRef.current = rId;
        setHoverReserveId(rId);
        rafScroll = window.requestAnimationFrame(stepAutoScroll);
      }
    };

    const moveAt = (clientX: number, clientY: number) => {
      const prev = dragRef.current;
      if (!prev) return;
      const dist = Math.hypot(clientX - prev.startX, clientY - prev.startY);
      const moved = prev.moved || dist > 6;
      const updated: ActiveDrag = { ...prev, x: clientX, y: clientY, moved };
      dragRef.current = updated;
      setDrag(updated);

      if (
        isFreeform &&
        prev.source === 'pitch' &&
        prev.sourceSlot !== undefined &&
        pitchRef.current &&
        moved
      ) {
        const pr = pitchRef.current.getBoundingClientRect();
        const rawX = ((clientX - pr.left) / Math.max(1, pr.width)) * 100;
        const rawY = ((clientY - pr.top) / Math.max(1, pr.height)) * 100;
        const clamped = clampPitchCoord({ x: rawX, y: rawY }, prev.sourceSlot === 0);
        const dc = { slot: prev.sourceSlot, x: clamped.x, y: clamped.y };
        dragCoordRef.current = dc;
        setDragCoord(dc);
        hoverSlotRef.current = null;
        setHoverSlot(null);
        hoverBenchIdRef.current = null;
        setHoverBenchId(null);
        hoverReserveIdRef.current = null;
        setHoverReserveId(null);
      } else {
        const slot = findSlotAtPoint(clientX, clientY);
        const bId = slot === null ? findCardPlayerIdAtPoint(benchZoneRef.current, 'data-bench-player-id', 'benchPlayerId', clientX, clientY) : null;
        const rId = slot === null && bId === null ? findCardPlayerIdAtPoint(reserveZoneRef.current, 'data-reserve-player-id', 'reservePlayerId', clientX, clientY) : null;
        hoverSlotRef.current = slot;
        setHoverSlot(slot);
        hoverBenchIdRef.current = bId;
        setHoverBenchId(bId);
        hoverReserveIdRef.current = rId;
        setHoverReserveId(rId);
      }

      if (moved && !rafScroll && (clientY < 90 || clientY > window.innerHeight - 60)) {
        rafScroll = window.requestAnimationFrame(stepAutoScroll);
      }
    };

    const finishDrag = () => {
      window.cancelAnimationFrame(rafScroll);
      const d = dragRef.current;
      const dc = dragCoordRef.current;
      const dropSlot = hoverSlotRef.current;
      const dropBenchId = hoverBenchIdRef.current;
      const dropReserveId = hoverReserveIdRef.current;
      if (d && d.moved) {
        justDraggedRef.current = true;
        window.setTimeout(() => {
          justDraggedRef.current = false;
        }, 70);
        if (isFreeform && d.source === 'pitch' && d.sourceSlot !== undefined && dc) {
          if (d.sourceSlot === 0) {
            showTacticNotice('Bramkarz musi pozostać w polu bramkowym.');
          } else {
            const nextCoords = {
              ...activeCustomCoords,
              [dc.slot]: { x: dc.x, y: dc.y },
            };
            const check = validateFreeformLineup(state.xi, nextCoords);
            if (check.ok) {
              onChange({
                ...state,
                tacticMode: 'freeform',
                customCoords: nextCoords,
              });
            } else {
              showTacticNotice(check.reason || 'Nieprawidłowe ustawienie.');
            }
          }
        } else if (dropSlot !== null) {
          if (d.source === 'pitch' && d.sourceSlot !== undefined && d.sourceSlot !== dropSlot) {
            const xi = [...state.xi];
            const tmp = xi[d.sourceSlot];
            xi[d.sourceSlot] = xi[dropSlot];
            xi[dropSlot] = tmp;
            onChange({ ...state, xi });
            setSelectedSlot(null);
          } else if (d.source === 'bench' || d.source === 'reserve') {
            assignPlayerToSlot(d.playerId, dropSlot);
          }
        } else if (dropBenchId !== null && dropBenchId !== d.playerId) {
          if (d.source === 'pitch' && d.sourceSlot !== undefined) {
            const bp = squad.find((p) => p.id === dropBenchId);
            if (bp && !bp.inj && !bp.susp && !bp.loanBackTo) {
              assignPlayerToSlot(dropBenchId, d.sourceSlot);
            }
          } else if (d.source === 'bench') {
            // Reorder players on the bench
            const nextBench = [...benchIds];
            const fromIdx = nextBench.indexOf(d.playerId);
            const toIdx = nextBench.indexOf(dropBenchId);
            if (fromIdx >= 0 && toIdx >= 0 && fromIdx !== toIdx) {
              const [movedPlayer] = nextBench.splice(fromIdx, 1);
              nextBench.splice(toIdx, 0, movedPlayer);
              onChange({ ...state, bench: nextBench });
            }
          } else if (d.source === 'reserve') {
            // Swap reserve player directly into the dropped bench card slot
            const rp = squad.find((p) => p.id === d.playerId);
            if (rp && !rp.inj && !rp.susp && !rp.loanBackTo) {
              const nextBench = [...benchIds];
              const toIdx = nextBench.indexOf(dropBenchId);
              if (toIdx >= 0) {
                nextBench[toIdx] = d.playerId;
                onChange({ ...state, bench: nextBench });
                const oldP = squad.find((p) => p.id === dropBenchId);
                showTacticNotice(
                  oldP
                    ? `Zamiana: ${shortPlayerName(rp.n)} ↔ ${shortPlayerName(oldP.n)}`
                    : `Na ławkę: ${shortPlayerName(rp.n)}`
                );
              }
            }
          }
        } else if (dropReserveId !== null && dropReserveId !== d.playerId) {
          if (d.source === 'pitch' && d.sourceSlot !== undefined) {
            const rp = squad.find((p) => p.id === dropReserveId);
            if (rp && !rp.inj && !rp.susp && !rp.loanBackTo) {
              assignPlayerToSlot(dropReserveId, d.sourceSlot);
            }
          } else if (d.source === 'bench') {
            // Swap bench player directly with the dropped reserve player
            const rp = squad.find((p) => p.id === dropReserveId);
            const bp = squad.find((p) => p.id === d.playerId);
            if (rp && !rp.inj && !rp.susp && !rp.loanBackTo) {
              const nextBench = [...benchIds];
              const fromIdx = nextBench.indexOf(d.playerId);
              if (fromIdx >= 0) {
                nextBench[fromIdx] = dropReserveId;
                onChange({ ...state, bench: nextBench });
                showTacticNotice(
                  bp
                    ? `Zamiana: ${shortPlayerName(rp.n)} ↔ ${shortPlayerName(bp.n)}`
                    : `Na ławkę: ${shortPlayerName(rp.n)}`
                );
              }
            } else {
              showTacticNotice('Nie można przenieść niedostępnego zawodnika na ławkę.');
            }
          }
        }
      }
      dragRef.current = null;
      dragCoordRef.current = null;
      hoverSlotRef.current = null;
      hoverBenchIdRef.current = null;
      hoverReserveIdRef.current = null;
      setDrag(null);
      setDragCoord(null);
      setHoverSlot(null);
      setHoverBenchId(null);
      setHoverReserveId(null);
    };

    const onTouchMove = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!t) return;
      const d = dragRef.current;
      if (d) {
        const dist = Math.hypot(t.clientX - d.startX, t.clientY - d.startY);
        if (d.moved || dist > 8) {
          if (e.cancelable) e.preventDefault();
        }
      }
      moveAt(t.clientX, t.clientY);
    };
    const onTouchEnd = () => finishDrag();
    const onMouseMove = (e: MouseEvent) => moveAt(e.clientX, e.clientY);
    const onMouseUp = () => finishDrag();

    document.addEventListener('touchmove', onTouchMove, { passive: false });
    document.addEventListener('touchend', onTouchEnd);
    document.addEventListener('touchcancel', onTouchEnd);
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);

    return () => {
      window.cancelAnimationFrame(rafScroll);
      document.removeEventListener('touchmove', onTouchMove);
      document.removeEventListener('touchend', onTouchEnd);
      document.removeEventListener('touchcancel', onTouchEnd);
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    };
  }, [
    Boolean(drag),
    findSlotAtPoint,
    findCardPlayerIdAtPoint,
    assignPlayerToSlot,
    isFreeform,
    activeCustomCoords,
    showTacticNotice,
    squad,
    benchIds,
    state,
    onChange,
  ]);

  const applyManualNumber = (playerId: number, newNum: number) => {
    const nextSquad = setPlayerNumber(squad, playerId, newNum);
    onChange({
      ...state,
      squads: { ...state.squads, [state.club]: nextSquad },
    });
    setNumEditPlayer(null);
  };

  const moveReserveToBench = (p: Player) => {
    if (p.inj || p.susp || p.loanBackTo || xiSet.has(p.id) || benchSet.has(p.id)) return;
    const nextBench = [...benchIds];
    if (nextBench.length >= BENCH_MAX) {
      let dropIdx = nextBench.length - 1;
      let lowest = Infinity;
      nextBench.forEach((bid, idx) => {
        const bp = squad.find((x) => x.id === bid);
        if (bp && bp.p !== 'B' && bp.o < lowest) {
          lowest = bp.o;
          dropIdx = idx;
        }
      });
      nextBench[dropIdx] = p.id;
    } else {
      nextBench.push(p.id);
    }
    onChange({ ...state, bench: nextBench });
  };

  const updateLineInstr = <K extends keyof LineInstructions>(
    key: K,
    val: LineInstructions[K]
  ) => {
    onChange({
      ...state,
      lineInstr: { ...lineInstr, [key]: val },
    });
  };

  const applyFormation = (form: FormKey) => {
    const nextXI = bestXI(squad, form);
    const nextState: CareerState = {
      ...state,
      form,
      tacticMode: 'fixed',
      roles: {},
      xi: nextXI,
    };
    onChange({ ...nextState, bench: fitBench(nextState) });
    setSelectedSlot(null);
  };

  const applyPressingTier = (tier: PressingTier) => {
    const meta = PRESSING_TIERS.find((t) => t.id === tier) || PRESSING_TIERS[1];
    const ins = [...state.ins] as [number, number, number, number];
    ins[1] = meta.pressVal;
    onChange({
      ...state,
      ins,
      outOfPossession: meta.outTactic,
    });
    setShowPressSheet(false);
  };

  const reservesCount = useMemo(
    () => squad.filter((p) => !xiSet.has(p.id) && !benchSet.has(p.id)).length,
    [squad, xiSet, benchSet]
  );

  const filteredSquad = useMemo(() => {
    const scopeList =
      listScope === 'reserves'
        ? squad.filter((p) => !xiSet.has(p.id) && !benchSet.has(p.id))
        : squad;
    const base = posFilter === 'ALL' ? scopeList : scopeList.filter((p) => p.p === posFilter);
    return [...base].sort((a, b) => {
      if (sortBy === 'ovr') return b.o - a.o;
      if (sortBy === 'fit') return b.f - a.f || b.o - a.o;
      if (sortBy === 'age') return a.a - b.a || b.o - a.o;
      if (sortBy === 'val') return playerValue(b) - playerValue(a);
      return 'BOPN'.indexOf(a.p) - 'BOPN'.indexOf(b.p) || b.o - a.o;
    });
  }, [squad, listScope, xiSet, benchSet, posFilter, sortBy]);

  // Compute live OVR & next fixture for Bottom Pre-Match Footer Bar
  const teamAvgOvr = useCallback(
    (teamId: string) => {
      const sq = state.squads[teamId];
      if (!sq || sq.length === 0) return CLUBS[teamId]?.ovr ?? 75;
      const top11 = [...sq].sort((a, b) => b.o - a.o).slice(0, 11);
      return Math.round(top11.reduce((acc, p) => acc + p.o, 0) / top11.length);
    },
    [state.squads]
  );

  const roundsTotal = isNational ? 0 : totalRounds(state.league);
  const seasonOver = !isNational && state.round >= roundsTotal;
  const fixture = useMemo(() => {
    if (isNational || seasonOver) return null;
    return getFixtures(state, state.round).find((pair) => pair.includes(state.club)) || null;
  }, [isNational, seasonOver, state]);

  const tableOrder = useMemo(
    () => (isNational ? [] : sortedTableIds(state.table)),
    [isNational, state.table]
  );

  const nextIntlOpp =
    isNational && state.intl && state.intl.stage !== 'done'
      ? getNextIntlOpponent(state.intl)
      : null;

  return (
    <div className="space-y-3.5 fc-view-enter">
      {/* Compact Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-2xl sm:text-3xl text-[#f4f7f5]">Skład i taktyka</h2>
          {!isNational && <MomentumBadge state={state} clubId={state.club} align="left" />}
        </div>

        <button
          type="button"
          onClick={() => {
            const nextXI = bestXI(squad, state.form);
            const nextState: CareerState = { ...state, xi: nextXI };
            onChange({ ...nextState, bench: fitBench(nextState) });
            setSelectedSlot(null);
          }}
          className="h-9 px-3 rounded-xl bg-[#131822] hover:bg-white/10 border border-white/12 text-xs font-semibold text-[#f4f7f5] flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <Zap size={13} className="text-[#A3E635]" />
          Najlepsza 11
        </button>
      </div>

      {/* Top Compact Toolbar Directly Above the Pitch: Formation Selector + Taktyka i polecenia */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar min-w-0">
            {(['4-3-3', '4-2-3-1', '4-4-2', '3-5-2'] as FormKey[]).map((f) => {
              const active = !isFreeform && state.form === f;
              return (
                <button
                  key={f}
                  type="button"
                  onClick={() => applyFormation(f)}
                  className={`h-9 px-2.5 rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 tabular-nums transition-colors ${
                    active
                      ? 'bg-[#A3E635] border-[#A3E635] text-[#0A0D12]'
                      : 'bg-[#131822] border-white/12 text-[#d5dde8] hover:border-white/30 hover:text-white'
                  }`}
                >
                  {f}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setShowFormSheet(true)}
              className="h-9 px-2.5 rounded-xl border border-white/12 bg-[#131822] text-[11px] font-semibold text-[#9ca8ba] hover:text-white hover:border-white/30 whitespace-nowrap shrink-0 transition-colors"
              title="Wszystkie formacje"
            >
              {!(['4-3-3', '4-2-3-1', '4-4-2', '3-5-2'] as FormKey[]).includes(state.form)
                ? state.form
                : 'Więcej'}
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setTacticTab('all');
              setShowTacticsSheet(true);
            }}
            className="h-9 px-3 rounded-xl bg-[#A3E635] hover:bg-[#b8f052] text-[#0A0D12] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors shadow-sm"
          >
            <SlidersHorizontal size={13} className="shrink-0" />
            <span>Taktyka i polecenia</span>
          </button>
        </div>

        {/* Mode Switcher: Fixed Formation vs Freeform Board */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 p-1 rounded-2xl bg-[#131822] border border-white/10">
            <button
              type="button"
              onClick={() => switchTacticMode('fixed')}
              className={`h-8 px-2.5 rounded-xl text-[11px] font-bold whitespace-nowrap transition-colors ${
                !isFreeform
                  ? 'bg-[#A3E635] text-[#0A0D12]'
                  : 'text-[#9ca8ba] hover:text-white'
              }`}
            >
              Sztywna formacja
            </button>
            <button
              type="button"
              onClick={() => switchTacticMode('freeform')}
              className={`h-8 px-2.5 rounded-xl text-[11px] font-bold whitespace-nowrap transition-colors ${
                isFreeform
                  ? 'bg-[#A3E635] text-[#0A0D12]'
                  : 'text-[#9ca8ba] hover:text-white'
              }`}
            >
              Własna tablica
            </button>
          </div>

          <div className="flex items-center p-0.5 rounded-xl bg-[#131822] border border-white/10">
            <button
              type="button"
              onClick={() => setViewMode('ovr')}
              className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap transition-colors ${
                viewMode === 'ovr'
                  ? 'bg-[#A3E635] text-[#0A0D12]'
                  : 'text-[#9ca8ba] hover:text-white'
              }`}
            >
              <Sparkles size={11} />
              OVR
            </button>
            <button
              type="button"
              onClick={() => setViewMode('condition')}
              className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap transition-colors ${
                viewMode === 'condition'
                  ? 'bg-[#A3E635] text-[#0A0D12]'
                  : 'text-[#9ca8ba] hover:text-white'
              }`}
            >
              <Activity size={11} />
              Kondycja
            </button>
          </div>
        </div>

        {/* Freeform Preset Bar (when active) */}
        {isFreeform && (
          <div className="rounded-2xl bg-[#131822] border border-[#A3E635]/30 p-2.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="px-2 py-0.5 rounded-lg bg-[#A3E635]/18 border border-[#A3E635]/50 text-[#A3E635] text-xs font-extrabold whitespace-nowrap tabular-nums">
                  {freeformName}
                </span>
                <span className="text-[11px] text-[#9ca8ba] truncate">
                  Przeciągaj zawodników w dowolne miejsce (BR zostaje w bramce)
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...state,
                      customCoords: getDefaultCoordsForFormation(state.form),
                    })
                  }
                  className="h-8 px-2.5 rounded-lg bg-white/8 hover:bg-white/14 text-[11px] font-semibold text-[#d5dde8]"
                >
                  Resetuj układ
                </button>
                <button
                  type="button"
                  onClick={() => setPresetSaveOpen((v) => !v)}
                  className="h-8 px-2.5 rounded-lg bg-[#A3E635] hover:bg-[#b8f052] text-[#0A0D12] text-[11px] font-bold flex items-center gap-1 whitespace-nowrap"
                >
                  <Save size={12} />
                  Zapisz własną formację
                </button>
              </div>
            </div>

            {presetSaveOpen && (
              <div className="flex items-center gap-2 pt-1 border-t border-white/10">
                <input
                  type="text"
                  value={presetNameInput}
                  onChange={(e) => setPresetNameInput(e.target.value)}
                  placeholder={`Nazwa (domyślnie: ${freeformName})`}
                  maxLength={22}
                  className="flex-1 h-9 px-3 rounded-xl bg-[#0A0D12]/80 border border-white/15 text-xs text-[#f4f7f5] placeholder:text-[#7b8799]"
                />
                <button
                  type="button"
                  onClick={handleSavePreset}
                  className="h-9 px-3 rounded-xl bg-emerald-500 text-[#0A0D12] text-xs font-bold whitespace-nowrap"
                >
                  Zapisz ({customPresets.length}/3)
                </button>
              </div>
            )}

            {customPresets.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {customPresets.map((preset) => (
                  <div
                    key={preset.id}
                    className="inline-flex items-center rounded-xl bg-[#0A0D12]/80 border border-white/12 overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => handleLoadPreset(preset)}
                      className="h-8 px-2.5 text-[11px] font-semibold text-[#f4f7f5] hover:text-[#A3E635] flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <span>{preset.name}</span>
                      <span className="text-[10px] text-[#9ca8ba]">{preset.formName}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeletePreset(preset.id)}
                      aria-label={`Usuń preset ${preset.name}`}
                      className="h-8 px-1.5 text-[#7b8799] hover:text-red-400 border-l border-white/10"
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tacticNotice && (
          <div className="rounded-xl bg-[#131822] border border-[#A3E635]/55 px-3 py-2 text-xs font-semibold text-[#A3E635]">
            {tacticNotice}
          </div>
        )}

        <div
          ref={pitchRef}
          className="relative rounded-2xl border-2 border-white/30 overflow-hidden shadow-2xl select-none h-[480px] sm:h-[510px]"
          style={{
            background:
              'repeating-linear-gradient(90deg, #135f37 0 44px, #176c3f 44px 88px)',
          }}
        >
          {/* Horizontal Pitch Markings */}
          {/* Left Goal & Penalty Area */}
          <div className="absolute left-0 top-1/2 -translate-y-1/2 w-12 sm:w-16 h-44 sm:h-52 border-y border-r border-white/35 bg-white/[0.02]" />
          <div className="absolute left-0 top-1/2 -translate-y-1/2 w-4 sm:w-6 h-20 sm:h-24 border-y border-r border-white/40" />
          {/* Halfway Line & Center Circle */}
          <div className="absolute inset-y-0 left-1/2 border-l border-white/35" />
          <div className="absolute left-1/2 top-1/2 w-24 h-24 sm:w-28 sm:h-28 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/35" />
          <div className="absolute left-1/2 top-1/2 w-2 h-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/65" />
          {/* Right Penalty Area & Goal */}
          <div className="absolute right-0 top-1/2 -translate-y-1/2 w-12 sm:w-16 h-44 sm:h-52 border-y border-l border-white/35 bg-white/[0.02]" />
          <div className="absolute right-0 top-1/2 -translate-y-1/2 w-4 sm:w-6 h-20 sm:h-24 border-y border-l border-white/40" />

          {/* Direction Hint Badge */}
          <div className="absolute top-2 right-3 text-[10px] font-bold tracking-widest uppercase text-white/55 pointer-events-none flex items-center gap-1">
            <span>Atak</span>
            <MoveRight size={12} />
          </div>

          {/* SVG Tactical Overlays: Passing Lanes & Movement Arrows */}
          {(showMovement || showPassing) && (
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              <defs>
                <marker
                  id="move-arrow-lime"
                  markerWidth="4"
                  markerHeight="4"
                  refX="3"
                  refY="2"
                  orient="auto"
                >
                  <polygon points="0 0, 4 2, 0 4" fill="#A3E635" />
                </marker>
                <marker
                  id="move-arrow-sky"
                  markerWidth="4"
                  markerHeight="4"
                  refX="3"
                  refY="2"
                  orient="auto"
                >
                  <polygon points="0 0, 4 2, 0 4" fill="#38bdf8" />
                </marker>
              </defs>

              {showPassing &&
                passingLanes.map((lane) => (
                  <line
                    key={lane.key}
                    x1={lane.x1}
                    y1={lane.y1}
                    x2={lane.x2}
                    y2={lane.y2}
                    stroke={lane.highlight ? '#38bdf8' : 'rgba(255,255,255,0.28)'}
                    strokeWidth={lane.highlight ? '0.65' : '0.35'}
                    strokeDasharray={lane.highlight ? '1.8 1.1' : '1.2 1.4'}
                    opacity={lane.highlight ? 0.88 : 0.55}
                  />
                ))}

              {showMovement &&
                movementArrows.map((arr) => (
                  <line
                    key={arr.id}
                    x1={arr.x1}
                    y1={arr.y1}
                    x2={arr.x2}
                    y2={arr.y2}
                    stroke={arr.color}
                    strokeWidth="0.7"
                    markerEnd={
                      arr.color === '#38bdf8' ? 'url(#move-arrow-sky)' : 'url(#move-arrow-lime)'
                    }
                    opacity="0.92"
                  />
                ))}
            </svg>
          )}

          {/* 11 Mini-Cards Positioned Horizontally */}
          {pitchDots.map((d) => {
            const p = squad.find((x) => x.id === state.xi[d.i]);
            const slotDp = getSlotDetailedPosition(
              state.form,
              d.i,
              isFreeform,
              isFreeform ? activeCustomCoords : undefined
            );
            const detPen = p ? getDetailedPositionPenalty(p, slotDp) : null;
            const penalty = detPen ? detPen.penalty : 0;
            const outOfPosSeverity = detPen ? detPen.severity : 'none';
            const isSelected = selectedSlot === d.i;
            const isDropHover = drag?.moved && hoverSlot === d.i && drag.sourceSlot !== d.i;
            const isFreeDraggingThis =
              isFreeform && drag?.moved && drag.source === 'pitch' && dragCoord?.slot === d.i;
            const isDraggedSelf =
              !isFreeDraggingThis &&
              drag?.moved &&
              drag.source === 'pitch' &&
              drag.sourceSlot === d.i;
            const instrBadge = p ? getInstructionBadgeText(getPlayerInstructions(state, p.id)) : undefined;

            return (
              <div
                key={d.i}
                className={`absolute -translate-x-1/2 -translate-y-1/2 ${
                  isFreeDraggingThis ? 'z-40 scale-105' : isSelected ? 'z-20' : 'z-10'
                }`}
                style={{ left: `${d.x}%`, top: `${d.y}%` }}
              >
                <MiniPitchCard
                  dataPitchSlot={d.i}
                  player={p}
                  slotPos={d.pos}
                  clubId={state.club}
                  captainId={captainPlayer?.id}
                  viewMode={viewMode}
                  penalty={penalty}
                  outOfPosSeverity={outOfPosSeverity}
                  selected={isSelected}
                  isDropHover={Boolean(isDropHover)}
                  isDragging={Boolean(isDraggedSelf)}
                  roleBadge={isFreeform ? d.roleCode : undefined}
                  instructionBadge={instrBadge}
                  onClick={() => handleDotClick(d.i)}
                  onTouchStart={
                    p ? (e) => handleTouchStartDrag(e, p.id, 'pitch', d.i) : undefined
                  }
                  onMouseDown={
                    p ? (e) => handleMouseDownDrag(e, p.id, 'pitch', d.i) : undefined
                  }
                />
              </div>
            );
          })}

          {drag?.moved && (
            <div className="absolute top-2 left-1/2 -translate-x-1/2 pointer-events-none z-30">
              <span className="px-3 py-1 rounded-full bg-[#0A0D12]/90 border border-[#A3E635] text-[#A3E635] text-[11px] font-semibold whitespace-nowrap">
                {isFreeform && drag.source === 'pitch'
                  ? drag.sourceSlot === 0
                    ? 'Bramkarz musi zostać w bramce'
                    : `Przesuwaj swobodnie · ${detectRoleFromCoords(dragCoord?.x ?? 50, dragCoord?.y ?? 50, false).label}`
                  : 'Upuść na boisko, ławkę lub rezerwę, aby zamienić'}
              </span>
            </div>
          )}
        </div>

        {/* Selected Pitch Slot Inspector Strip (FC IQ Role + Quick Swap + Card + Number) */}
        {selectedSlot !== null && (
          <div className="fc-card border border-[#A3E635]/55 rounded-2xl p-3.5 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#f4f7f5] truncate">
                  {currentPlayer ? `#${currentPlayer.num} ${currentPlayer.n}` : 'Wolna pozycja'} ·{' '}
                  <span className="text-[#A3E635]">
                    {isFreeform && pitchDots[selectedSlot]?.roleLabel
                      ? `${pitchDots[selectedSlot].roleLabel} (${pitchDots[selectedSlot].roleCode})`
                      : POS_LABEL[slots[selectedSlot]]}
                  </span>
                </div>
                <p className="text-xs text-[#9ca8ba]">
                  {currentPlayer && (() => {
                    const dp = getSlotDetailedPosition(
                      state.form,
                      selectedSlot,
                      isFreeform,
                      isFreeform ? activeCustomCoords : undefined
                    );
                    const pen = getDetailedPositionPenalty(currentPlayer, dp);
                    return pen.penalty > 0
                      ? `Uwaga (${dp}): ${pen.label}. Przekwalifikuj w karcie zawodnika! `
                      : '';
                  })()}
                  Kliknij inną pozycję na boisku lub zawodnika z „Rezerwowych”, aby zamienić.
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                {currentPlayer && (
                  <>
                    {currentPlayer.p !== 'B' && (
                      <button
                        type="button"
                        onClick={() => {
                          setPreviewInitialTab('instructions');
                          setPreviewPlayer(currentPlayer);
                        }}
                        className="h-9 px-2.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-xs font-semibold text-emerald-300 flex items-center gap-1"
                      >
                        Instrukcje ({getPlayerInstructions(state, currentPlayer.id).length}/2)
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setNumEditPlayer(currentPlayer)}
                      className="h-9 px-2.5 rounded-xl bg-white/8 hover:bg-white/15 text-xs font-semibold text-[#f4f7f5] flex items-center gap-1"
                    >
                      <Hash size={12} className="text-[#A3E635]" />
                      Nr #{currentPlayer.num}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewInitialTab('profile');
                        setPreviewPlayer(currentPlayer);
                      }}
                      className="h-9 px-3 rounded-xl bg-[#A3E635]/15 hover:bg-[#A3E635]/25 text-xs font-semibold text-[#A3E635]"
                    >
                      Karta
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedSlot(null)}
                  className="h-9 px-2.5 rounded-xl bg-white/6 hover:bg-white/12 text-xs text-[#9ca8ba] hover:text-white"
                >
                  Zamknij
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className="block text-xs">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-[#c7d1de]">Rola taktyczna (FC IQ)</span>
                  {currentPlayer && (() => {
                    const activeRole =
                      state.roles[selectedSlot] || ROLES[slots[selectedSlot]][0];
                    const fit = getRoleFit(currentPlayer, activeRole);
                    return (
                      <span
                        className={`font-bold tabular-nums ${
                          fit.bonus > 0
                            ? 'text-emerald-400'
                            : fit.bonus < 0
                              ? 'text-red-400'
                              : 'text-[#9ca8ba]'
                        }`}
                      >
                        {fit.label}
                      </span>
                    );
                  })()}
                </div>
                <select
                  value={state.roles[selectedSlot] || ROLES[slots[selectedSlot]][0]}
                  onChange={(e) =>
                    onChange({
                      ...state,
                      roles: { ...state.roles, [selectedSlot]: e.target.value },
                    })
                  }
                  className="w-full h-11 px-3 rounded-xl bg-[#0A0D12]/80 border border-white/10 text-base sm:text-xs text-[#f4f7f5]"
                >
                  {ROLES[slots[selectedSlot]].map((role) => {
                    const fit = currentPlayer ? getRoleFit(currentPlayer, role) : null;
                    return (
                      <option key={role} value={role}>
                        {role}
                        {fit ? ` (${fit.bonus > 0 ? `+${fit.bonus}` : fit.bonus} OVR)` : ''}
                      </option>
                    );
                  })}
                </select>
                <span className="text-[11px] text-[#7b8799] block mt-1">
                  {ROLE_DESC[state.roles[selectedSlot] || ROLES[slots[selectedSlot]][0]]}
                </span>
              </label>

              <label className="block text-xs">
                <span className="text-[#c7d1de] block mb-1">Wstaw dowolnego gracza</span>
                <select
                  value={state.xi[selectedSlot] ?? ''}
                  onChange={(e) => assignPlayerToSlot(Number(e.target.value))}
                  className="w-full h-11 px-3 rounded-xl bg-[#0A0D12]/80 border border-white/10 text-base sm:text-xs text-[#f4f7f5]"
                >
                  <option value="">Wybierz zawodnika</option>
                  {squad
                    .filter((p) => !p.inj && !p.susp && !p.loanBackTo)
                    .sort((a, b) => b.o - a.o)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        #{p.num} {p.n} ({POS_LABEL[p.p]} · OVR {p.o} · {p.f}%)
                      </option>
                    ))}
                </select>
              </label>
            </div>
          </div>
        )}
      </div>

      {/* Quick Settings + Style Presets + Overlay Toggles (Tucked cleanly under the pitch) */}
      <div className="space-y-2.5">
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => setShowCaptainSheet(true)}
            className="fc-tile fc-card rounded-2xl px-3 py-2 text-left flex items-center justify-between gap-2 min-h-[54px] border border-white/10 hover:border-amber-400/50 transition-colors"
          >
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-wider font-semibold text-[#9ca8ba] flex items-center gap-1">
                <Crown size={11} className="text-amber-400 shrink-0" />
                <span>Kapitan</span>
              </div>
              <div className="font-display text-sm sm:text-lg text-[#f4f7f5] truncate mt-0.5 leading-tight">
                {captainPlayer ? shortPlayerName(captainPlayer.n) : 'Wybierz'}
              </div>
            </div>
            <span className="w-5 h-5 rounded-md bg-amber-400 text-[#0A0D12] text-[10px] font-black grid place-items-center shrink-0">
              C
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowPressSheet(true)}
            className="fc-tile fc-card rounded-2xl px-3 py-2 text-left flex items-center justify-between gap-2 min-h-[54px] border border-white/10 hover:border-[#A3E635]/50 transition-colors"
          >
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-wider font-semibold text-[#9ca8ba] flex items-center gap-1">
                <Flame size={11} className="text-[#A3E635] shrink-0" />
                <span>Pressing</span>
              </div>
              <div className="font-display text-sm sm:text-lg text-[#f4f7f5] truncate mt-0.5 leading-tight">
                {activePressMeta.label}
              </div>
            </div>
            <span className="px-1.5 py-0.5 rounded-md bg-[#A3E635]/15 border border-[#A3E635]/35 text-[#A3E635] text-[10px] font-bold tabular-nums shrink-0">
              {state.ins[1]}/5
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowFormSheet(true)}
            className="fc-tile fc-card rounded-2xl px-3 py-2 text-left flex items-center justify-between gap-2 min-h-[54px] border border-white/10 hover:border-sky-400/50 transition-colors"
          >
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-wider font-semibold text-[#9ca8ba] flex items-center gap-1">
                <Shield size={11} className="text-sky-400 shrink-0" />
                <span>Styl</span>
              </div>
              <div className="font-display text-sm sm:text-lg text-[#f4f7f5] truncate mt-0.5 leading-tight">
                {state.style}
              </div>
            </div>
          </button>
        </div>

        <div className="fc-card rounded-2xl px-3 py-2 border border-white/10 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {(Object.keys(PRESETS) as PresetStyle[]).map((style) => {
              const active = state.style === style;
              return (
                <button
                  key={style}
                  type="button"
                  onClick={() =>
                    onChange({
                      ...state,
                      style,
                      ins: [...PRESETS[style]],
                    })
                  }
                  className={`h-8 px-2.5 rounded-xl border text-[11px] font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-[#A3E635]/18 border-[#A3E635] text-[#f4f7f5]'
                      : 'bg-[#0A0D12]/60 border-white/10 text-[#9ca8ba] hover:text-[#f4f7f5] hover:border-white/25'
                  }`}
                >
                  <PresetJerseyIcon
                    primary={club.primary}
                    secondary={club.secondary}
                    stripe={club.stripe || '#A3E635'}
                    active={active}
                  />
                  <span>{style}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              aria-pressed={showMovement}
              onClick={() => setShowMovement((v) => !v)}
              className={`h-8 px-2.5 rounded-xl border text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap transition-colors ${
                showMovement
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                  : 'bg-[#0A0D12]/60 border-white/10 text-[#9ca8ba] hover:text-white'
              }`}
            >
              <MoveRight size={13} />
              Ruch
            </button>
            <button
              type="button"
              aria-pressed={showPassing}
              onClick={() => setShowPassing((v) => !v)}
              className={`h-8 px-2.5 rounded-xl border text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap transition-colors ${
                showPassing
                  ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                  : 'bg-[#0A0D12]/60 border-white/10 text-[#9ca8ba] hover:text-white'
              }`}
            >
              <Route size={13} />
              Podanie
            </button>
          </div>
        </div>
      </div>

      {/* 4. Clean 5-Column „Rezerwowi” Grid (No Repeating ŁAWKA Badges) */}
      <section className="fc-card rounded-2xl p-3.5 sm:p-4 border border-white/10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users size={16} className="text-[#A3E635]" />
            <h3 className="font-display text-xl text-[#f4f7f5]">Ławka rezerwowych</h3>
            <span className="px-2 py-0.5 rounded-full bg-white/8 text-[11px] font-semibold text-[#c7d1de] tabular-nums">
              {benchGridPlayers.length}/{BENCH_MAX}
            </span>
          </div>
          <span className="text-[11px] text-[#9ca8ba]">
            {selectedSlot !== null
              ? `Kliknij kartę, aby wstawić za ${currentPlayer ? shortPlayerName(currentPlayer.n) : 'pozycję'}`
              : 'Przeciągnij na boisko lub kliknij, aby podejrzeć'}
          </span>
        </div>

        {benchGridPlayers.length === 0 ? (
          <p className="text-xs text-[#9ca8ba] py-2">
            Brak zawodników na ławce rezerwowych.
          </p>
        ) : (
          <div ref={benchZoneRef} className="grid grid-cols-5 gap-1.5 sm:gap-2">
            {benchGridPlayers.map((p) => {
              const isDraggingCard = drag?.moved && drag.playerId === p.id;
              const isDropTarget = Boolean(drag?.moved && hoverBenchId === p.id && drag.playerId !== p.id);
              const disabledDrop = Boolean(p.inj || p.susp);

              return (
                <div
                  key={p.id}
                  data-bench-player-id={p.id}
                  className={`relative flex flex-col items-center rounded-xl transition-all ${
                    isDropTarget ? 'ring-2 ring-[#A3E635] bg-[#A3E635]/15 scale-[1.04]' : ''
                  }`}
                >
                  <MiniPitchCard
                    player={p}
                    clubId={state.club}
                    captainId={captainPlayer?.id}
                    viewMode={viewMode}
                    selected={selectedSlot !== null && !disabledDrop}
                    isDragging={Boolean(isDraggingCard)}
                    compact
                    onClick={() => {
                      if (justDraggedRef.current) return;
                      if (selectedSlot !== null && !disabledDrop) {
                        assignPlayerToSlot(p.id, selectedSlot);
                      } else {
                        setPreviewPlayer(p);
                      }
                    }}
                    onTouchStart={
                      !disabledDrop
                        ? (e) => handleTouchStartDrag(e, p.id, 'bench')
                        : undefined
                    }
                    onMouseDown={
                      !disabledDrop
                        ? (e) => handleMouseDownDrag(e, p.id, 'bench')
                        : undefined
                    }
                  />
                </div>
              );
            })}
          </div>
        )}

        {overflowReservePlayers.length > 0 && (
          <div className="pt-2.5 border-t border-white/10 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#9ca8ba]">
                Poza kadrą meczową (Rezerwy)
              </h4>
              <span className="text-[11px] font-semibold text-[#7b8799] tabular-nums">
                {overflowReservePlayers.length}
              </span>
            </div>
            <div ref={reserveZoneRef} className="grid grid-cols-5 gap-1.5 sm:gap-2">
              {overflowReservePlayers.map((p) => {
                const isDraggingCard = drag?.moved && drag.playerId === p.id;
                const isDropTarget = Boolean(drag?.moved && hoverReserveId === p.id && drag.playerId !== p.id);
                const disabledDrop = Boolean(p.inj || p.susp);

                return (
                  <div
                    key={p.id}
                    data-reserve-player-id={p.id}
                    className={`relative flex flex-col items-center rounded-xl transition-all ${
                      isDropTarget ? 'ring-2 ring-amber-400 bg-amber-400/15 scale-[1.04]' : ''
                    }`}
                  >
                    <MiniPitchCard
                      player={p}
                      clubId={state.club}
                      captainId={captainPlayer?.id}
                      viewMode={viewMode}
                      selected={selectedSlot !== null && !disabledDrop}
                      isDragging={Boolean(isDraggingCard)}
                      compact
                      onClick={() => {
                        if (justDraggedRef.current) return;
                        if (selectedSlot !== null && !disabledDrop) {
                          assignPlayerToSlot(p.id, selectedSlot);
                        } else {
                          setPreviewPlayer(p);
                        }
                      }}
                      onTouchStart={
                        !disabledDrop
                          ? (e) => handleTouchStartDrag(e, p.id, 'reserve')
                          : undefined
                      }
                      onMouseDown={
                        !disabledDrop
                          ? (e) => handleMouseDownDrag(e, p.id, 'reserve')
                          : undefined
                      }
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* 5. Full Squad Management Section (Search/Filter/Sort/Transfer/Sell/Numbers) */}
      <section className="space-y-3.5 pt-1">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="font-display text-2xl text-[#f4f7f5]">
            {listScope === 'reserves'
              ? `Pozostała kadra (${reservesCount})`
              : `Cała kadra pierwszego zespołu (${squad.length})`}
          </h3>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-[#131822] border border-white/10 rounded-2xl">
              <button
                type="button"
                onClick={() => setListScope('reserves')}
                className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                  listScope === 'reserves'
                    ? 'bg-[#A3E635] text-[#0A0D12]'
                    : 'text-[#9ca8ba] hover:text-white'
                }`}
              >
                Poza kadrą ({reservesCount})
              </button>
              <button
                type="button"
                onClick={() => setListScope('all')}
                className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                  listScope === 'all'
                    ? 'bg-[#A3E635] text-[#0A0D12]'
                    : 'text-[#9ca8ba] hover:text-white'
                }`}
              >
                Cała kadra ({squad.length})
              </button>
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#131822] border border-white/10 rounded-2xl">
              {(['ALL', 'B', 'O', 'P', 'N'] as const).map((pos) => (
                <button
                  key={pos}
                  type="button"
                  onClick={() => setPosFilter(pos)}
                  className={`min-h-[36px] px-2.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                    posFilter === pos
                      ? 'bg-[#A3E635] text-[#0A0D12]'
                      : 'text-[#9ca8ba] hover:text-white'
                  }`}
                >
                  {pos === 'ALL' ? 'Wszyscy' : POS_LABEL[pos]}
                </button>
              ))}
            </div>

            <select
              aria-label="Sortuj kadrę"
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as 'pos' | 'ovr' | 'fit' | 'age' | 'val')
              }
              className="h-11 px-3 rounded-2xl bg-[#131822] border border-white/10 text-base sm:text-xs text-[#f4f7f5]"
            >
              <option value="pos">Pozycja</option>
              <option value="ovr">OVR</option>
              <option value="fit">Kondycja</option>
              <option value="age">Najmłodsi</option>
              <option value="val">Wartość</option>
            </select>
          </div>
        </div>

        {filteredSquad.length === 0 ? (
          <div className="fc-card rounded-2xl p-6 text-center text-sm text-[#9ca8ba]">
            Brak zawodników w tym widoku.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredSquad.map((p) => {
              const inXI = xiSet.has(p.id);
              const onBench = benchSet.has(p.id);
              const extras: string[] = [formatMoney(playerValue(p))];
              if (inXI) extras.unshift('W 11');
              else if (onBench) extras.unshift('Ławka');
              if (p.loanBackTo) {
                extras.push('Dołączy po sezonie');
              } else if (p.leavingTo) {
                extras.push('Sprzedany');
              } else if (p.loanFrom) {
                extras.push(p.loanBuyOption ? 'Wypoż.' : 'Wypożyczony');
              } else if (p.transferListed) {
                extras.push('Lista transf.');
              } else if (p.loanListed) {
                extras.push('Lista wypoż.');
              } else if (p.squadRole) {
                extras.push(SQUAD_ROLE_LABEL[p.squadRole]);
              }

              return (
                <PlayerCard
                  key={p.id}
                  p={p}
                  clubId={state.club}
                  selected={inXI}
                  isDragging={Boolean(drag?.moved && drag.playerId === p.id)}
                  onClick={() => setPreviewPlayer(p)}
                  onEditNumber={() => setNumEditPlayer(p)}
                  dragHandleProps={
                    !p.inj && !p.susp && !p.loanBackTo
                      ? {
                          onTouchStart: (e) =>
                            handleTouchStartDrag(
                              e,
                              p.id,
                              inXI ? 'pitch' : onBench ? 'bench' : 'reserve',
                              inXI ? state.xi.indexOf(p.id) : undefined
                            ),
                          onMouseDown: (e) =>
                            handleMouseDownDrag(
                              e,
                              p.id,
                              inXI ? 'pitch' : onBench ? 'bench' : 'reserve',
                              inXI ? state.xi.indexOf(p.id) : undefined
                            ),
                        }
                      : undefined
                  }
                  subtitleExtra={extras.join(' · ')}
                />
              );
            })}
          </div>
        )}
      </section>

      {/* 6. Bottom Pre-Match Footer Bar (Clubs, Crests, Ranks, OVRs & Start Match CTA) */}
      {isNational && state.intl ? (
        <section className="fc-card rounded-2xl p-4 sm:p-5 border border-[#A3E635]/35 bg-gradient-to-r from-[#131b29] via-[#101620] to-[#122019] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          {nextIntlOpp ? (
            <>
              <div className="flex items-center justify-between sm:justify-start gap-4 flex-1 min-w-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <ClubBadge id={`NAT:${state.intl.nationCode}`} size={38} />
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#f4f7f5] truncate">
                      {natDef?.flag} {natDef?.name}
                    </div>
                    <div className="text-[11px] text-[#9ca8ba] tabular-nums">
                      OVR {teamAvgOvr(state.club)} · {state.form}
                    </div>
                  </div>
                </div>

                <div className="text-center shrink-0 px-2">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#A3E635]">
                    {state.intl.tournamentName}
                  </div>
                  <div className="font-display text-lg text-[#f4f7f5]">VS</div>
                  <div className="text-[10px] text-[#9ca8ba] whitespace-nowrap">
                    {nextIntlOpp.label}
                  </div>
                </div>

                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="text-right min-w-0">
                    <div className="text-sm font-bold text-[#f4f7f5] truncate">
                      {getNation(nextIntlOpp.code).flag} {getNation(nextIntlOpp.code).name}
                    </div>
                    <div className="text-[11px] text-[#9ca8ba] tabular-nums">
                      Rep. {getNation(nextIntlOpp.code).reputation}
                    </div>
                  </div>
                  <ClubBadge id={`NAT:${nextIntlOpp.code}`} size={38} />
                </div>
              </div>

              {onStartIntlMatch && (
                <button
                  type="button"
                  onClick={onStartIntlMatch}
                  className="h-12 px-6 rounded-2xl bg-gradient-to-r from-[#A3E635] to-[#10B981] hover:brightness-105 text-[#0A0D12] font-display text-xl tracking-wide flex items-center justify-center gap-2 shadow-lg shrink-0"
                >
                  <Play size={17} fill="currentColor" />
                  Rozegraj mecz
                </button>
              )}
            </>
          ) : (
            <div className="text-sm text-[#c7d1de]">
              Cykl turniejowy zakończony — przejdź do Centrali, aby rozpocząć nowy sezon kadry.
            </div>
          )}
        </section>
      ) : (
        <section className="fc-card rounded-2xl p-4 sm:p-5 border border-[#A3E635]/35 bg-gradient-to-r from-[#131b29] via-[#101620] to-[#122019]">
          {fixture ? (
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center justify-between gap-3 flex-1 min-w-0">
                {/* Home Team */}
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <ClubBadge
                    id={fixture[0]}
                    custom={fixture[0] === state.club ? state.crest : null}
                    size={40}
                  />
                  <div className="min-w-0">
                    <div className="text-sm sm:text-base font-bold text-[#f4f7f5] truncate">
                      {CLUBS[fixture[0]]?.name}
                    </div>
                    <div className="text-[11px] text-[#9ca8ba] tabular-nums flex items-center gap-1.5">
                      <span>Poz. #{Math.max(1, tableOrder.indexOf(fixture[0]) + 1)}</span>
                      <span>·</span>
                      <span className="text-[#A3E635] font-semibold">
                        OVR {teamAvgOvr(fixture[0])}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Round + VS */}
                <div className="text-center shrink-0 px-2">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#A3E635] tabular-nums">
                    Kolejka {state.round + 1}/{roundsTotal}
                  </div>
                  <div className="font-display text-xl text-[#f4f7f5] leading-none my-0.5">
                    VS
                  </div>
                  <div className="text-[10px] text-[#9ca8ba] whitespace-nowrap">
                    {fixture[0] === state.club ? 'U siebie' : 'Wyjazd'}
                  </div>
                </div>

                {/* Away Team */}
                <div className="flex items-center justify-end gap-2.5 min-w-0 flex-1">
                  <div className="text-right min-w-0">
                    <div className="text-sm sm:text-base font-bold text-[#f4f7f5] truncate">
                      {CLUBS[fixture[1]]?.name}
                    </div>
                    <div className="text-[11px] text-[#9ca8ba] tabular-nums flex items-center justify-end gap-1.5">
                      <span>Poz. #{Math.max(1, tableOrder.indexOf(fixture[1]) + 1)}</span>
                      <span>·</span>
                      <span className="text-[#A3E635] font-semibold">
                        OVR {teamAvgOvr(fixture[1])}
                      </span>
                    </div>
                  </div>
                  <ClubBadge
                    id={fixture[1]}
                    custom={fixture[1] === state.club ? state.crest : null}
                    size={40}
                  />
                </div>
              </div>

              {onStartMatch && (
                <button
                  type="button"
                  onClick={() => onStartMatch(fixture)}
                  className="h-12 px-6 rounded-2xl bg-gradient-to-r from-[#A3E635] to-[#10B981] hover:brightness-105 text-[#0A0D12] font-display text-xl tracking-wide flex items-center justify-center gap-2 shadow-lg shrink-0"
                >
                  <Play size={17} fill="currentColor" />
                  Rozegraj mecz
                </button>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-[#c7d1de]">
              <span>
                {seasonOver
                  ? 'Sezon ligowy zakończony — wróć do Centrali, aby podsumować rozgrywki.'
                  : `Kolejka ${state.round + 1}/${roundsTotal} — Twój zespół ma w tej kolejce pauzę.`}
              </span>
              <span className="text-xs text-[#9ca8ba] tabular-nums">
                Pozycja #{Math.max(1, tableOrder.indexOf(state.club) + 1)} · OVR{' '}
                {teamAvgOvr(state.club)}
              </span>
            </div>
          )}
        </section>
      )}

      {/* Floating Touch/Mouse Drag Ghost */}
      {drag?.moved && (() => {
        const dp = squad.find((x) => x.id === drag.playerId);
        if (!dp) return null;
        return (
          <div
            className="fixed z-50 pointer-events-none -translate-x-1/2 -translate-y-full flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#0A0D12]/95 border-2 border-[#A3E635] shadow-2xl"
            style={{ left: drag.x, top: drag.y - 14 }}
          >
            <span
              className="font-display w-7 h-7 rounded-full grid place-items-center text-sm border"
              style={{
                backgroundColor: club.primary,
                borderColor: club.secondary,
                color: '#fff',
              }}
            >
              {dp.num}
            </span>
            <span className="text-xs font-semibold text-[#f4f7f5] whitespace-nowrap">
              {shortPlayerName(dp.n)}
            </span>
            <span className="text-[11px] font-semibold text-[#A3E635] tabular-nums">
              {dp.o}
            </span>
          </div>
        );
      })()}

      {/* Bottom Sheet: Captain Picker */}
      <BottomSheet
        open={showCaptainSheet}
        onClose={() => setShowCaptainSheet(false)}
        maxWidthClass="sm:max-w-md"
        ariaLabel="Wybierz kapitana"
        subtitle="Opaska kapitańska podnosi przywództwo drużyny na boisku"
        title="Wybór kapitana"
      >
        <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
          {[...squad]
            .sort((a, b) => setPieceSkill(b, 'cap') - setPieceSkill(a, 'cap') || b.o - a.o)
            .map((p) => {
              const active = captainPlayer?.id === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    onChange({ ...state, sp: { ...state.sp, cap: p.id } });
                    setShowCaptainSheet(false);
                  }}
                  className={`w-full rounded-xl px-3.5 py-2.5 border text-left flex items-center justify-between gap-2 transition-colors ${
                    active
                      ? 'bg-amber-400/18 border-amber-400 text-[#f4f7f5]'
                      : 'bg-white/5 border-white/10 text-[#d5dde8] hover:bg-white/10'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">
                      #{p.num} {p.n}
                    </div>
                    <div className="text-[11px] text-[#9ca8ba] tabular-nums">
                      {POS_LABEL[p.p]} · OVR {p.o} · Przywództwo {setPieceSkill(p, 'cap')}
                    </div>
                  </div>
                  {active && (
                    <span className="px-2 py-0.5 rounded-md bg-amber-400 text-[#0A0D12] text-[10px] font-black">
                      KAPITAN
                    </span>
                  )}
                </button>
              );
            })}
        </div>
      </BottomSheet>

      {/* Bottom Sheet: Pressing Quick Selector */}
      <BottomSheet
        open={showPressSheet}
        onClose={() => setShowPressSheet(false)}
        maxWidthClass="sm:max-w-md"
        ariaLabel="Wybierz poziom pressingu"
        subtitle="Decyduje o agresywności doskoku i zużyciu kondycji"
        title="Intensywność pressingu"
      >
        <div className="space-y-2.5">
          {PRESSING_TIERS.map((tier) => {
            const active = pressingTier === tier.id;
            return (
              <button
                key={tier.id}
                type="button"
                onClick={() => applyPressingTier(tier.id)}
                className={`w-full rounded-2xl p-3.5 border text-left transition-colors ${
                  active
                    ? 'bg-[#A3E635]/18 border-[#A3E635] text-[#f4f7f5]'
                    : 'bg-white/5 border-white/10 text-[#d5dde8] hover:bg-white/10'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-xl">{tier.label}</span>
                  <span className="text-xs font-bold text-[#A3E635] tabular-nums">
                    Pressing {tier.pressVal}/5
                  </span>
                </div>
                <p className="text-xs text-[#9ca8ba] mt-1 leading-snug">{tier.desc}</p>
              </button>
            );
          })}
        </div>
      </BottomSheet>

      {/* Bottom Sheet: Formation / Tactic Quick Selector */}
      <BottomSheet
        open={showFormSheet}
        onClose={() => setShowFormSheet(false)}
        maxWidthClass="sm:max-w-lg"
        ariaLabel="Wybierz formację"
        subtitle="Automatycznie ustawi najlepszych zawodników na nowych pozycjach"
        title="Formacja i ustawienie"
        footer={
          <button
            type="button"
            onClick={() => {
              setShowFormSheet(false);
              setShowTacticsSheet(true);
            }}
            className="w-full h-11 rounded-xl bg-white/10 hover:bg-white/15 text-[#f4f7f5] font-semibold text-xs flex items-center justify-center gap-1.5"
          >
            <SlidersHorizontal size={14} className="text-[#A3E635]" />
            Otwórz polecenia taktyczne i stałe fragmenty
          </button>
        }
      >
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {(Object.keys(FORM_ROWS) as FormKey[]).map((f) => {
            const active = state.form === f;
            return (
              <button
                key={f}
                type="button"
                onClick={() => {
                  applyFormation(f);
                  setShowFormSheet(false);
                }}
                className={`rounded-xl px-3 py-2.5 border text-left transition-colors ${
                  active
                    ? 'bg-[#A3E635] border-[#A3E635] text-[#0A0D12]'
                    : 'bg-white/5 border-white/10 text-[#f4f7f5] hover:bg-white/10'
                }`}
              >
                <div className="font-display text-lg leading-tight">{f}</div>
                <div
                  className={`text-[10px] mt-0.5 ${
                    active ? 'text-[#0A0D12]/80 font-semibold' : 'text-[#9ca8ba]'
                  }`}
                >
                  {FORM_ROWS[f].replace(/,/g, '-').replace(/O/g, 'O').length ? FORM_ROWS[f] : ''}
                </div>
              </button>
            );
          })}
        </div>
      </BottomSheet>

      {/* iOS Bottom Sheet: Polecenia taktyczne (suwaki + stałe fragmenty + fazy gry) */}
      <BottomSheet
        open={showTacticsSheet}
        onClose={() => setShowTacticsSheet(false)}
        maxWidthClass="sm:max-w-2xl"
        ariaLabel="Polecenia taktyczne"
        subtitle={`Formacja ${state.form} · ${state.style}`}
        title="Polecenia taktyczne"
        footer={
          <button
            type="button"
            onClick={() => setShowTacticsSheet(false)}
            className="w-full h-11 rounded-xl bg-[#A3E635] hover:bg-[#b8f052] text-[#0A0D12] font-bold text-sm"
          >
            Gotowe
          </button>
        }
      >
        <div className="space-y-5">
          {/* Quick Section Tabs inside BottomSheet */}
          <div className="flex items-center gap-1 p-1 rounded-2xl bg-[#0A0D12]/80 border border-white/10 overflow-x-auto">
            {(
              [
                ['all', 'Wszystko'],
                ['advanced', 'Styl i pressing'],
                ['sliders', 'Suwaki'],
                ['phases', 'Z/Bez piłki i linie'],
                ['setpieces', 'Stałe fragmenty'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setTacticTab(k)}
                className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  tacticTab === k
                    ? 'bg-[#A3E635] text-[#0A0D12]'
                    : 'text-[#9ca8ba] hover:text-white'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          {(tacticTab === 'all' || tacticTab === 'advanced') && (
            <div className="space-y-4">
              {/* Styl rozgrywania (Passing Style) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-xl text-[#f4f7f5]">Styl rozgrywania</h3>
                  <span className="text-xs font-semibold text-[#A3E635]">
                    {getPassingStyleMeta(state.passingStyle).short}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {PASSING_STYLE_OPTS.map((opt) => {
                    const active = (state.passingStyle || 'balanced') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChange({ ...state, passingStyle: opt.id })}
                        className={`text-left rounded-xl px-3 py-2.5 border transition-colors ${
                          active
                            ? 'bg-[#A3E635]/18 border-[#A3E635] text-[#f4f7f5]'
                            : 'bg-white/5 border-white/10 text-[#c7d1de] hover:bg-white/10'
                        }`}
                      >
                        <div className="text-xs font-bold">{opt.label}</div>
                        <div className="text-[11px] text-[#9ca8ba] mt-0.5 leading-snug">
                          {opt.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Wysokość linii obrony Slider */}
              <div className="rounded-2xl bg-[#0A0D12]/65 border border-white/10 p-3.5 space-y-2">
                {(() => {
                  const dl = getDefLineMeta(state.defLineLevel);
                  return (
                    <>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[#f4f7f5]">Wysokość linii obrony</span>
                        <span className="text-[#A3E635] font-bold">{dl.label}</span>
                      </div>
                      <input
                        type="range"
                        min={1}
                        max={3}
                        step={1}
                        value={dl.value}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          const chosen = DEF_LINE_OPTS.find((o) => o.value === v) || DEF_LINE_OPTS[1];
                          const ins = [...state.ins] as [number, number, number, number];
                          ins[0] = chosen.lineVal;
                          onChange({ ...state, defLineLevel: chosen.id, ins });
                        }}
                        className="w-full"
                      />
                      <div className="flex justify-between text-[11px] text-[#9ca8ba]">
                        <span>Niska</span>
                        <span>Średnia</span>
                        <span>Wysoka</span>
                      </div>
                      <p className="text-[11px] text-[#7b8799] leading-snug">{dl.desc}</p>
                    </>
                  );
                })()}
              </div>

              {/* Intensywność pressingu */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#f4f7f5]">Intensywność pressingu</span>
                  <span className="text-emerald-400 font-semibold">
                    {getPressLevelMeta(state.pressLevel).short}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {PRESS_LEVEL_OPTS.map((opt) => {
                    const active = (state.pressLevel || 'balanced') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          const ins = [...state.ins] as [number, number, number, number];
                          ins[1] = opt.id === 'gegenpress' ? 5 : opt.id === 'save' ? 1 : 3;
                          onChange({
                            ...state,
                            pressLevel: opt.id,
                            ins,
                            outOfPossession:
                              opt.id === 'gegenpress'
                                ? 'gegenpress'
                                : opt.id === 'save'
                                  ? 'lowblock'
                                  : 'midblock',
                          });
                        }}
                        className={`text-left rounded-xl px-3 py-2.5 border transition-colors ${
                          active
                            ? opt.id === 'gegenpress'
                              ? 'bg-amber-400/20 border-amber-400 text-[#f4f7f5]'
                              : 'bg-emerald-500/20 border-emerald-400 text-[#f4f7f5]'
                            : 'bg-white/5 border-white/10 text-[#c7d1de] hover:bg-white/10'
                        }`}
                      >
                        <div className="text-xs font-bold">{opt.label}</div>
                        <div className="text-[11px] text-[#9ca8ba] mt-0.5 leading-snug">
                          {opt.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Kierunek ataku */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#f4f7f5]">Kierunek ataku</span>
                  <span className="text-[#A3E635] font-semibold">
                    {getAttackFocusMeta(state.attackFocus).short}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {ATTACK_FOCUS_OPTS.map((opt) => {
                    const active = (state.attackFocus || 'center') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChange({ ...state, attackFocus: opt.id })}
                        className={`text-left rounded-xl px-3 py-2.5 border transition-colors ${
                          active
                            ? 'bg-[#A3E635]/18 border-[#A3E635] text-[#f4f7f5]'
                            : 'bg-white/5 border-white/10 text-[#c7d1de] hover:bg-white/10'
                        }`}
                      >
                        <div className="text-xs font-bold">{opt.label}</div>
                        <div className="text-[11px] text-[#9ca8ba] mt-0.5 leading-snug">
                          {opt.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {(tacticTab === 'all' || tacticTab === 'sliders') && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xl text-[#f4f7f5]">Filozofia i suwaki taktyczne</h3>
                <span className="text-xs text-[#A3E635] font-semibold">{state.style}</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {(Object.keys(PRESETS) as PresetStyle[]).map((style) => {
                  const active = state.style === style;
                  return (
                    <button
                      key={style}
                      type="button"
                      onClick={() =>
                        onChange({ ...state, style, ins: [...PRESETS[style]] })
                      }
                      className={`h-10 px-3 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap truncate ${
                        active
                          ? 'bg-[#A3E635] text-[#0A0D12]'
                          : 'bg-white/6 text-[#d5dde8] hover:bg-white/12'
                      }`}
                    >
                      {style}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-3 pt-2">
                {TACTIC_SLIDERS.map(([title, leftLabel, rightLabel], idx) => (
                  <label key={title} className="block text-sm">
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-medium text-[#d5dde8]">{title}</span>
                      <span className="text-[#A3E635] font-semibold tabular-nums">
                        {state.ins[idx]}/5
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={5}
                      value={state.ins[idx]}
                      onChange={(e) => {
                        const ins = [...state.ins] as [number, number, number, number];
                        ins[idx] = Number(e.target.value);
                        onChange({ ...state, ins, style: 'Własny' });
                      }}
                      className="w-full"
                    />
                    <div className="flex justify-between text-[11px] text-[#7b8799]">
                      <span>{leftLabel}</span>
                      <span>{rightLabel}</span>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          )}

          {(tacticTab === 'all' || tacticTab === 'phases') && (
            <>
              <div className={`${tacticTab === 'all' ? 'pt-4 border-t border-white/10' : ''} space-y-4`}>
                <h3 className="font-display text-xl text-[#f4f7f5]">Faza gry: Z piłką vs. Bez piłki</h3>

                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[#A3E635]">
                    Gdy drużyna ma piłkę ({getInPossessionMeta(state.inPossession).short})
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {IN_POSSESSION_OPTS.map((opt) => {
                      const active = (state.inPossession || 'wide') === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onChange({ ...state, inPossession: opt.id })}
                          className={`text-left rounded-xl px-3 py-2.5 border transition-colors ${
                            active
                              ? 'bg-[#A3E635]/18 border-[#A3E635] text-[#f4f7f5]'
                              : 'bg-white/5 border-white/10 text-[#c7d1de] hover:bg-white/10'
                          }`}
                        >
                          <div className="text-xs font-bold">{opt.label}</div>
                          <div className="text-[11px] text-[#9ca8ba] mt-0.5 leading-snug">
                            {opt.desc}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-semibold text-emerald-400">
                    Gdy drużyna broni ({getOutOfPossessionMeta(state.outOfPossession).short})
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {OUT_OF_POSSESSION_OPTS.map((opt) => {
                      const active = (state.outOfPossession || 'midblock') === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onChange({ ...state, outOfPossession: opt.id })}
                          className={`text-left rounded-xl px-3 py-2.5 border transition-colors ${
                            active
                              ? 'bg-emerald-500/20 border-emerald-400 text-[#f4f7f5]'
                              : 'bg-white/5 border-white/10 text-[#c7d1de] hover:bg-white/10'
                          }`}
                        >
                          <div className="text-xs font-bold">{opt.label}</div>
                          <div className="text-[11px] text-[#9ca8ba] mt-0.5 leading-snug">
                            {opt.desc}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-white/10 space-y-3 text-xs">
                <h3 className="font-display text-xl text-[#f4f7f5]">Polecenia formacji</h3>

                <div>
                  <span className="text-[#9ca8ba] block mb-1.5">Obrońcy</span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => updateLineInstr('def', 'stay')}
                      className={`h-10 px-3 rounded-xl font-semibold transition-colors ${
                        lineInstr.def === 'stay'
                          ? 'bg-[#A3E635] text-[#0A0D12]'
                          : 'bg-white/6 text-[#d5dde8] hover:bg-white/12'
                      }`}
                    >
                      Zostawaj z tyłu
                    </button>
                    <button
                      type="button"
                      onClick={() => updateLineInstr('def', 'join')}
                      className={`h-10 px-3 rounded-xl font-semibold transition-colors ${
                        lineInstr.def === 'join'
                          ? 'bg-[#A3E635] text-[#0A0D12]'
                          : 'bg-white/6 text-[#d5dde8] hover:bg-white/12'
                      }`}
                    >
                      Podłączaj się do ataku
                    </button>
                  </div>
                </div>

                <div>
                  <span className="text-[#9ca8ba] block mb-1.5">Pomocnicy</span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => updateLineInstr('mid', 'mark')}
                      className={`h-10 px-3 rounded-xl font-semibold transition-colors ${
                        lineInstr.mid === 'mark'
                          ? 'bg-[#A3E635] text-[#0A0D12]'
                          : 'bg-white/6 text-[#d5dde8] hover:bg-white/12'
                      }`}
                    >
                      Krycie ścisłe
                    </button>
                    <button
                      type="button"
                      onClick={() => updateLineInstr('mid', 'free')}
                      className={`h-10 px-3 rounded-xl font-semibold transition-colors ${
                        lineInstr.mid === 'free'
                          ? 'bg-[#A3E635] text-[#0A0D12]'
                          : 'bg-white/6 text-[#d5dde8] hover:bg-white/12'
                      }`}
                    >
                      Wolny elektron
                    </button>
                  </div>
                </div>

                <div>
                  <span className="text-[#9ca8ba] block mb-1.5">Napastnicy</span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => updateLineInstr('att', 'run')}
                      className={`h-10 px-3 rounded-xl font-semibold transition-colors ${
                        lineInstr.att === 'run'
                          ? 'bg-[#A3E635] text-[#0A0D12]'
                          : 'bg-white/6 text-[#d5dde8] hover:bg-white/12'
                      }`}
                    >
                      Wbiegaj za plecy
                    </button>
                    <button
                      type="button"
                      onClick={() => updateLineInstr('att', 'drop')}
                      className={`h-10 px-3 rounded-xl font-semibold transition-colors ${
                        lineInstr.att === 'drop'
                          ? 'bg-[#A3E635] text-[#0A0D12]'
                          : 'bg-white/6 text-[#d5dde8] hover:bg-white/12'
                      }`}
                    >
                      Cofaj się po piłkę
                    </button>
                  </div>
                </div>

                <div className="pt-2 space-y-2">
                  <span className="text-[#9ca8ba] block">Nastawienie odbioru piłki</span>
                  <div className="grid grid-cols-3 gap-2">
                    {(['cautious', 'normal', 'aggressive'] as TackleMode[]).map((tm) => (
                      <button
                        key={tm}
                        type="button"
                        onClick={() => onChange({ ...state, tackle: tm })}
                        className={`h-10 px-2 rounded-xl text-[11px] font-semibold transition-colors leading-tight ${
                          tackleMode === tm
                            ? tm === 'aggressive'
                              ? 'bg-amber-400 text-[#0A0D12]'
                              : 'bg-[#A3E635] text-[#0A0D12]'
                            : 'bg-white/6 text-[#d5dde8] hover:bg-white/12'
                        }`}
                      >
                        {TACKLE_LABELS[tm].label}
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-[#7b8799] leading-snug">
                    {TACKLE_LABELS[tackleMode].desc}
                  </p>
                </div>

                <div className="pt-2 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#f4f7f5] flex items-center gap-1.5">
                      <ShieldAlert
                        size={14}
                        className={offsideTrap ? 'text-amber-300' : 'text-[#7b8799]'}
                      />
                      Pułapki ofsajdowe
                    </div>
                    <p className="text-[11px] text-[#7b8799] mt-0.5">
                      Wyższa linia obrony: częstsze spalone rywala, większe ryzyko kontry.
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-pressed={offsideTrap}
                    onClick={() => onChange({ ...state, offsideTrap: !offsideTrap })}
                    className={`h-10 px-4 rounded-xl text-xs font-bold shrink-0 transition-colors ${
                      offsideTrap
                        ? 'bg-amber-400 text-[#0A0D12]'
                        : 'bg-white/8 text-[#d5dde8] hover:bg-white/14'
                    }`}
                  >
                    {offsideTrap ? 'Włączone' : 'Wyłączone'}
                  </button>
                </div>
              </div>
            </>
          )}

          {(tacticTab === 'all' || tacticTab === 'setpieces') && (
            <div className={`${tacticTab === 'all' ? 'pt-4 border-t border-white/10' : ''} space-y-3`}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-xl text-[#f4f7f5]">Stałe fragmenty</h3>
                <span className="text-[11px] text-[#9ca8ba]">Wybór z wyjściowej 11</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(Object.keys(SET_PIECE_LABELS) as SetPieceKey[]).map((k) => {
                  const xiPlayers = squad.filter((p) => xiSet.has(p.id));
                  const pool = xiPlayers.length > 0 ? xiPlayers : squad;
                  const taker = pool.find((p) => p.id === state.sp[k]) || squad.find((p) => p.id === state.sp[k]);
                  const takerPs = taker ? getPlayerPlayStyle(taker) : null;
                  return (
                    <label key={k} className="block text-xs">
                      <span className="text-[#9ca8ba] block mb-1 tabular-nums">
                        {SET_PIECE_LABELS[k]} · {setPieceSkill(taker, k)}
                        {k === 'cap' ? ' przyw.' : '%'}
                        {takerPs ? ` · ${takerPs.shortLabel}` : ''}
                      </span>
                      <select
                        value={state.sp[k] ?? ''}
                        onChange={(e) =>
                          onChange({
                            ...state,
                            sp: { ...state.sp, [k]: Number(e.target.value) },
                          })
                        }
                        className="w-full h-11 px-2.5 rounded-xl bg-[#0A0D12]/80 border border-white/10 text-base sm:text-xs text-[#f4f7f5]"
                      >
                        <option value="">Wybierz z 11</option>
                        {[...pool]
                          .sort((a, b) => setPieceSkill(b, k) - setPieceSkill(a, k))
                          .map((p) => {
                            const ps = getPlayerPlayStyle(p);
                            return (
                              <option key={p.id} value={p.id}>
                                {p.n} ({POS_LABEL[p.p]} {p.o} · {ps.shortLabel}) · {setPieceSkill(p, k)}
                                {k === 'cap' ? '' : '%'}
                              </option>
                            );
                          })}
                      </select>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </BottomSheet>

      {/* iOS Bottom Sheet: Player Detail Preview */}
      <PlayerDetailSheet
        player={previewPlayer}
        clubId={state.club}
        initialTab={previewInitialTab}
        instructions={previewPlayer ? getPlayerInstructions(state, previewPlayer.id) : []}
        onChangeInstructions={
          previewPlayer
            ? (ids) => updatePlayerInstructions(previewPlayer.id, ids)
            : undefined
        }
        onStartPosTraining={
          previewPlayer
            ? (target) => {
                const nextSquad = squad.map((pl) =>
                  pl.id === previewPlayer.id ? startPositionTraining(pl, target) : pl
                );
                const updatedPl = nextSquad.find((pl) => pl.id === previewPlayer.id) || null;
                onChange({
                  ...state,
                  squads: { ...state.squads, [state.club]: nextSquad },
                });
                setPreviewPlayer(updatedPl);
                showTacticNotice(
                  `Rozpoczęto trening pozycji ${target} dla ${previewPlayer.n}.`
                );
              }
            : undefined
        }
        onCancelPosTraining={
          previewPlayer
            ? () => {
                const nextSquad = squad.map((pl) =>
                  pl.id === previewPlayer.id ? cancelPositionTraining(pl) : pl
                );
                const updatedPl = nextSquad.find((pl) => pl.id === previewPlayer.id) || null;
                onChange({
                  ...state,
                  squads: { ...state.squads, [state.club]: nextSquad },
                });
                setPreviewPlayer(updatedPl);
              }
            : undefined
        }
        onClose={() => {
          setPreviewPlayer(null);
          setPreviewInitialTab('profile');
        }}
        onEditNumber={(pl) => {
          setPreviewPlayer(null);
          setPreviewInitialTab('profile');
          setNumEditPlayer(pl);
        }}
        actions={
          previewPlayer ? (
            <div className="space-y-2">
              <div className="flex gap-2">
                {!xiSet.has(previewPlayer.id) &&
                  !benchSet.has(previewPlayer.id) &&
                  !previewPlayer.inj &&
                  !previewPlayer.susp && (
                    <button
                      type="button"
                      onClick={() => {
                        if (selectedSlot !== null) assignPlayerToSlot(previewPlayer.id);
                        else moveReserveToBench(previewPlayer);
                        setPreviewPlayer(null);
                      }}
                      className="flex-1 h-11 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 font-semibold text-sm flex items-center justify-center gap-1.5"
                    >
                      <ArrowLeftRight size={14} />
                      {selectedSlot !== null ? 'Wstaw do 11' : 'Przenieś na ławkę'}
                    </button>
                  )}
                {!isNational && previewPlayer.loanFrom && previewPlayer.loanBuyOption && (
                  <button
                    type="button"
                    disabled={state.budget < previewPlayer.loanBuyOption}
                    onClick={() => {
                      const next = exerciseLoanBuyOption(state, previewPlayer.id);
                      if (next) {
                        onChange(next);
                        setPreviewPlayer(null);
                      }
                    }}
                    className="flex-1 h-11 rounded-xl bg-[#A3E635] hover:bg-[#b8f052] disabled:opacity-35 text-[#0A0D12] font-bold text-sm"
                  >
                    Wykup ({formatMoney(previewPlayer.loanBuyOption)})
                  </button>
                )}
                {!isNational && !previewPlayer.loanFrom && (
                  <button
                    type="button"
                    onClick={() => {
                      const p = previewPlayer;
                      setPreviewPlayer(null);
                      setSellTarget(p);
                    }}
                    className="flex-1 h-11 rounded-xl bg-[#A3E635] hover:bg-[#b8f052] text-[#0A0D12] font-bold text-sm"
                  >
                    Wystaw / Sprzedaj
                  </button>
                )}
              </div>

              {!isNational && !previewPlayer.loanFrom && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const next = togglePlayerListing(state, previewPlayer.id, 'transfer');
                      onChange(next);
                      const updated = (next.squads[next.club] || []).find(
                        (x) => x.id === previewPlayer.id
                      );
                      setPreviewPlayer(updated || null);
                    }}
                    className={`h-10 rounded-xl border text-xs font-semibold transition-colors ${
                      previewPlayer.transferListed
                        ? 'bg-amber-400/20 border-amber-400 text-amber-300'
                        : 'bg-white/6 border-white/10 text-[#d5dde8] hover:bg-white/12'
                    }`}
                  >
                    {previewPlayer.transferListed ? 'Zdejmij z listy transf.' : 'Lista transferowa'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = togglePlayerListing(state, previewPlayer.id, 'loan');
                      onChange(next);
                      const updated = (next.squads[next.club] || []).find(
                        (x) => x.id === previewPlayer.id
                      );
                      setPreviewPlayer(updated || null);
                    }}
                    className={`h-10 rounded-xl border text-xs font-semibold transition-colors ${
                      previewPlayer.loanListed
                        ? 'bg-sky-400/20 border-sky-400 text-sky-300'
                        : 'bg-white/6 border-white/10 text-[#d5dde8] hover:bg-white/12'
                    }`}
                  >
                    {previewPlayer.loanListed ? 'Zdejmij z listy wypoż.' : 'Lista wypożyczeń'}
                  </button>
                </div>
              )}
            </div>
          ) : undefined
        }
      />

      {numEditPlayer && (
        <NumberEditModal
          player={numEditPlayer}
          squad={squad}
          onSave={(num) => applyManualNumber(numEditPlayer.id, num)}
          onClose={() => setNumEditPlayer(null)}
        />
      )}

      {sellTarget && (
        <SellNegotiationModal
          state={state}
          player={sellTarget}
          windowOpen={windowOpen}
          onConfirmSale={(demand) => {
            onSell(sellTarget, demand);
            setSellTarget(null);
          }}
          onClose={() => setSellTarget(null)}
        />
      )}
    </div>
  );
}

interface NumberEditModalProps {
  player: Player;
  squad: Player[];
  onSave: (num: number) => void;
  onClose: () => void;
}

function NumberEditModal({ player, squad, onSave, onClose }: NumberEditModalProps) {
  const [val, setVal] = useState<string>(String(player.num));
  const parsed = Number(val);
  const valid = Number.isInteger(parsed) && parsed >= 1 && parsed <= 99;
  const owner = valid
    ? squad.find((p) => p.id !== player.id && p.num === parsed)
    : undefined;

  const takenMap = useMemo(() => {
    const m = new Map<number, Player>();
    squad.forEach((p) => {
      if (p.id !== player.id) m.set(p.num, p);
    });
    return m;
  }, [squad, player.id]);

  return (
    <BottomSheet
      open
      onClose={onClose}
      maxWidthClass="sm:max-w-md"
      ariaLabel="Numer na koszulce"
      subtitle={`${player.n} · obecny numer #${player.num}`}
      title="Numer na koszulce"
      footer={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 h-11 rounded-xl bg-white/8 hover:bg-white/15 text-sm font-medium text-[#d5dde8]"
          >
            Anuluj
          </button>
          <button
            type="button"
            disabled={!valid || parsed === player.num}
            onClick={() => onSave(parsed)}
            className="flex-1 h-11 rounded-xl bg-[#A3E635] hover:bg-[#b8f052] disabled:opacity-35 text-[#0A0D12] text-sm font-bold transition-colors"
          >
            {owner ? `Zamień z ${shortPlayerName(owner.n)}` : `Ustaw #${valid ? parsed : ''}`}
          </button>
        </div>
      }
    >
      <div className="flex items-center gap-3">
        <input
          type="number"
          min={1}
          max={99}
          value={val}
          onChange={(e) => setVal(e.target.value)}
          aria-label="Nowy numer (1–99)"
          className="w-24 h-12 px-3 rounded-xl bg-[#0A0D12]/80 border border-white/15 focus:border-[#A3E635] font-display text-3xl text-center text-[#f4f7f5] tabular-nums focus:outline-none"
        />
        <div className="flex-1 text-xs leading-snug">
          {!valid ? (
            <span className="text-red-400">Wpisz liczbę całkowitą od 1 do 99.</span>
          ) : owner ? (
            <span className="text-amber-300">
              Numer <b>#{parsed}</b> zajmuje <b>{owner.n}</b>. Zapisanie zamieni ich numery ({owner.n} dostanie #{player.num}).
            </span>
          ) : parsed === player.num ? (
            <span className="text-[#9ca8ba]">To obecny numer zawodnika.</span>
          ) : (
            <span className="text-[#A3E635]">Numer #{parsed} jest wolny!</span>
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="text-[11px] text-[#7b8799]">
          Szybki wybór (1–99) · przyciemnione numery są zajęte
        </div>
        <div className="grid grid-cols-11 gap-1 max-h-48 overflow-y-auto pr-1">
          {Array.from({ length: 99 }, (_, i) => i + 1).map((n) => {
            const taken = takenMap.get(n);
            const active = parsed === n;
            return (
              <button
                key={n}
                type="button"
                title={taken ? `${n} — ${taken.n}` : `Wolny numer ${n}`}
                onClick={() => setVal(String(n))}
                className={`h-8 rounded-lg text-[11px] font-semibold tabular-nums transition-colors ${
                  active
                    ? 'bg-[#A3E635] text-[#0A0D12]'
                    : taken
                      ? 'bg-white/4 text-[#6b7688] border border-white/8'
                      : 'bg-white/8 text-[#d5dde8] hover:bg-white/15'
                }`}
              >
                {n}
              </button>
            );
          })}
        </div>
      </div>
    </BottomSheet>
  );
}
