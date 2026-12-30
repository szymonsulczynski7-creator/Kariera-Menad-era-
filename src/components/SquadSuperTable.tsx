import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  BriefcaseMedical,
  Building2,
  ClipboardList,
  FileSignature,
  Footprints,
  GraduationCap,
  Hash,
  Menu,
  MessageSquare,
  Play,
  Save,
  Shirt,
  SlidersHorizontal,
  Trophy,
  Zap,
} from 'lucide-react';
import { getActiveSlotId, saveCareerState } from '../game/saveManager';
import {
  CLUBS,
  LEAGUES,
  formatMoney,
  playerValue,
  setPlayerNumber,
} from '../game/data';
import {
  BENCH_MAX,
  bestXI,
  fitBench,
  getFixtures,
  sortedTableIds,
  totalRounds,
  totalWages,
} from '../game/engine';
import { markPlayerPhotoBroken, usePlayerPhoto } from '../game/mediaCache';
import { getNation, getNextIntlOpponent } from '../game/nations';
import {
  cancelPositionTraining,
  startPositionTraining,
} from '../game/positions';
import {
  getContractExpiryLabel,
  getFootCode,
  getNationFlag,
  getNextMatchDateLabel,
  getOvrCircleClass,
  getPlayStyleBadges,
  getPosLineBadgeClass,
  getShortPosCode,
} from '../game/skHelpers';
import {
  exerciseLoanBuyOption,
  togglePlayerListing,
} from '../game/transfers';
import type {
  CareerState,
  Player,
  PlayerInstructionId,
  Position,
  SellDemand,
} from '../game/types';
import { BottomSheet } from './BottomSheet';
import { ClubBadge } from './ClubBadge';
import { ContractRenewalSheet } from './ContractRenewalSheet';
import { FormArrowBadge } from './MomentumBadge';
import { LineupPresetsSheet } from './LineupPresetsSheet';
import { PlayerDetailSheet } from './PlayerDetailSheet';
import { SellNegotiationModal } from './SellNegotiationModal';
import { SquadView } from './SquadView';

interface SquadSuperTableProps {
  state: CareerState;
  onChange: (next: CareerState) => void;
  onSell: (p: Player, demand: SellDemand) => void;
  windowOpen: boolean;
  onStartMatch: (fx: [string, string]) => void;
  onStartIntlMatch?: () => void;
  onOpenFacilities: () => void;
  onOpenMenu: () => void;
  onOpenKits: () => void;
  onOpenAcademy: () => void;
  onOpenSocial: () => void;
  onOpenFinances: () => void;
  onOpenNational?: () => void;
}

function SoccerBallIcon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={`w-3 h-3 shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <circle cx="8" cy="8" r="6.4" />
      <polygon points="8,4.6 10.6,6.5 9.6,9.5 6.4,9.5 5.4,6.5" fill="currentColor" stroke="none" opacity="0.85" />
    </svg>
  );
}

function TablePlayerThumb({ player, clubId }: { player: Player; clubId: string }) {
  const club = CLUBS[clubId];
  const [failed, setFailed] = useState(false);
  const photoUrl = usePlayerPhoto(player.n, club?.name, true, false);

  useEffect(() => {
    setFailed(false);
  }, [photoUrl, player.id]);

  if (photoUrl && !failed) {
    return (
      <div className="relative w-10 h-10 sm:w-11 sm:h-11 rounded-xl overflow-hidden bg-gradient-to-b from-[#1e293b] to-[#0A0D12] border border-white/15 shrink-0">
        <img
          src={photoUrl}
          alt={player.n}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => {
            setFailed(true);
            markPlayerPhotoBroken(player.n);
          }}
          className="w-full h-full object-contain object-bottom p-0.5"
        />
        <span className="absolute bottom-0.5 left-0.5 px-1 rounded bg-[#0A0D12]/90 border border-white/20 text-[9px] font-display font-bold leading-tight text-white tabular-nums">
          {player.num}
        </span>
      </div>
    );
  }

  return (
    <div
      className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl grid place-items-center font-display text-lg text-white border shrink-0 tabular-nums"
      style={{
        background: `linear-gradient(135deg, ${club?.primary || '#1e293b'} 55%, ${club?.secondary || '#0f172a'} 55%)`,
        borderColor: club?.stripe || '#A3E635',
        textShadow: '0 1px 3px rgba(0,0,0,0.8)',
      }}
    >
      {player.num}
    </div>
  );
}

export function SquadSuperTable({
  state,
  onChange,
  onSell,
  windowOpen,
  onStartMatch,
  onStartIntlMatch,
  onOpenFacilities,
  onOpenMenu,
  onOpenKits,
  onOpenAcademy,
  onOpenSocial,
  onOpenFinances,
  onOpenNational,
}: SquadSuperTableProps) {
  const [posFilter, setPosFilter] = useState<'ALL' | Position>('ALL');
  const [sortBy, setSortBy] = useState<'pos' | 'ovr' | 'goals' | 'assists' | 'age' | 'val'>('pos');
  const [showTacticsModal, setShowTacticsModal] = useState(false);
  const [showQuickMenu, setShowQuickMenu] = useState(false);
  const [showPresetsSheet, setShowPresetsSheet] = useState(false);
  const [previewPlayer, setPreviewPlayer] = useState<Player | null>(null);
  const [renewTarget, setRenewTarget] = useState<Player | null>(null);
  const [sellTarget, setSellTarget] = useState<Player | null>(null);
  const [numEditPlayer, setNumEditPlayer] = useState<Player | null>(null);
  const [quickSaveToast, setQuickSaveToast] = useState<string | null>(null);

  const isNational = state.mode === 'national';
  const club = CLUBS[state.club];
  const league = LEAGUES[state.league];
  const squad = state.squads[state.club] || [];
  const xiSet = useMemo(
    () => new Set(state.xi.filter((id): id is number => id !== null)),
    [state.xi]
  );
  const benchIds = useMemo(() => fitBench(state), [state]);
  const benchSet = useMemo(() => new Set(benchIds), [benchIds]);

  const order = useMemo(
    () => (isNational ? [] : sortedTableIds(state.table)),
    [isNational, state.table]
  );
  const place = isNational ? 1 : Math.max(1, order.indexOf(state.club) + 1);
  const roundsTotal = isNational ? 0 : totalRounds(state.league);
  const seasonOver = !isNational && state.round >= roundsTotal;
  const fixture = useMemo(() => {
    if (isNational || seasonOver) return null;
    return getFixtures(state, state.round).find((pair) => pair.includes(state.club)) || null;
  }, [isNational, seasonOver, state]);

  const nextDateLabel = getNextMatchDateLabel(state);
  const wages = totalWages(state);
  const wageRatio = Math.min(100, Math.round((wages / Math.max(1, state.wageCap)) * 100));
  const readyCount = state.xi.filter(Boolean).length;
  const nextIntlOpp =
    isNational && state.intl && state.intl.stage !== 'done'
      ? getNextIntlOpponent(state.intl)
      : null;

  const filteredPlayers = useMemo(() => {
    const base = posFilter === 'ALL' ? squad : squad.filter((p) => p.p === posFilter);
    return [...base].sort((a, b) => {
      if (sortBy === 'ovr') return b.o - a.o;
      if (sortBy === 'goals') return (b.goals || 0) - (a.goals || 0) || b.o - a.o;
      if (sortBy === 'assists') return (b.assists || 0) - (a.assists || 0) || b.o - a.o;
      if (sortBy === 'age') return a.a - b.a || b.o - a.o;
      if (sortBy === 'val') return playerValue(b) - playerValue(a);
      const lineDiff = 'BOPN'.indexOf(a.p) - 'BOPN'.indexOf(b.p);
      if (lineDiff !== 0) return lineDiff;
      const inXIDiff = (xiSet.has(b.id) ? 1 : 0) - (xiSet.has(a.id) ? 1 : 0);
      if (inXIDiff !== 0) return inXIDiff;
      return b.o - a.o;
    });
  }, [squad, posFilter, sortBy, xiSet]);

  const movePlayerToBench = (p: Player) => {
    if (p.inj || p.susp || p.loanBackTo || benchSet.has(p.id)) return;
    const nextBench = [...benchIds];
    if (xiSet.has(p.id)) {
      const xi = state.xi.map((id) => (id === p.id ? null : id));
      if (nextBench.length < BENCH_MAX) nextBench.push(p.id);
      onChange({ ...state, xi, bench: nextBench });
    } else {
      if (nextBench.length >= BENCH_MAX) nextBench[nextBench.length - 1] = p.id;
      else nextBench.push(p.id);
      onChange({ ...state, bench: nextBench });
    }
  };

  const updatePlayerInstructions = (playerId: number, ids: PlayerInstructionId[]) => {
    onChange({
      ...state,
      playerInstructions: { ...(state.playerInstructions || {}), [playerId]: ids.slice(0, 3) },
    });
  };

  const handlePlay = () => {
    if (isNational) {
      onStartIntlMatch?.();
    } else if (fixture) {
      onStartMatch(fixture);
    } else {
      onOpenMenu();
    }
  };

  const natDef = isNational && state.intl ? getNation(state.intl.nationCode) : null;

  return (
    <div className="space-y-3 pb-24 fc-view-enter">
      {/* 1. Superkickoff Top Club Card */}
      <section className="fc-card rounded-2xl p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Left: Club Crest, Name, Position, Round */}
          <div className="flex items-center gap-3 min-w-0">
            <ClubBadge
              id={state.club}
              custom={isNational ? null : state.crest}
              size={48}
              className="shrink-0"
            />
            <div className="min-w-0">
              <h2 className="font-display text-2xl sm:text-[26px] leading-none text-[#f4f7f5] truncate">
                {natDef ? `${natDef.flag} ${natDef.name}` : club?.name || state.club}
              </h2>
              <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-xs text-[#9ca8ba] mt-1 tabular-nums">
                {isNational && state.intl ? (
                  <span className="text-[#A3E635] font-semibold">
                    {state.intl.tournamentName} · Cykl {state.intl.cycleYear || 1}/4
                  </span>
                ) : (
                  <>
                    <span className="font-bold text-[#A3E635]">{place}. miejsce</span>
                    <span>·</span>
                    <span>{league?.name}</span>
                    <span>·</span>
                    <span>Kol. {Math.min(roundsTotal, state.round + 1)}/{roundsTotal}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Right: Compact Next Match Card + Shortcut Buttons */}
          <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
            {fixture ? (
              <div className="rounded-xl bg-[#0A0D12]/80 border border-white/10 px-2.5 py-1.5 flex items-center gap-2">
                <div className="flex items-center gap-1.5">
                  <ClubBadge
                    id={fixture[0]}
                    custom={fixture[0] === state.club ? state.crest : null}
                    size={24}
                  />
                  <span className="text-[10px] font-bold text-[#A3E635]">VS</span>
                  <ClubBadge
                    id={fixture[1]}
                    custom={fixture[1] === state.club ? state.crest : null}
                    size={24}
                  />
                </div>
                <div className="text-[10px] leading-tight text-[#cbd5e1] tabular-nums pl-1 border-l border-white/10">
                  <div className="font-semibold text-[#f4f7f5]">{nextDateLabel}</div>
                  <div className="text-[#8f9db2]">
                    {fixture[0] === state.club ? 'Dom' : 'Wyjazd'}
                  </div>
                </div>
              </div>
            ) : nextIntlOpp && natDef ? (
              <div className="rounded-xl bg-[#0A0D12]/80 border border-white/10 px-2.5 py-1.5 flex items-center gap-2">
                <ClubBadge id={`NAT:${natDef.code}`} size={24} />
                <span className="text-[10px] font-bold text-[#A3E635]">VS</span>
                <ClubBadge id={`NAT:${nextIntlOpp.code}`} size={24} />
                <span className="text-[10px] text-[#cbd5e1]">{nextIntlOpp.label}</span>
              </div>
            ) : null}

            {!isNational && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onOpenFacilities}
                  title="Stadion i Infrastruktura"
                  aria-label="Stadion i Infrastruktura"
                  className="w-9 h-9 rounded-xl bg-white/8 hover:bg-white/14 border border-white/12 text-[#A3E635] grid place-items-center transition-colors"
                >
                  <Building2 size={16} />
                </button>
                <button
                  type="button"
                  onClick={onOpenMenu}
                  title="Biuro i Zarząd"
                  aria-label="Biuro i Zarząd"
                  className="w-9 h-9 rounded-xl bg-white/8 hover:bg-white/14 border border-white/12 text-[#cbd5e1] hover:text-white grid place-items-center transition-colors"
                >
                  <ClipboardList size={16} />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Two Crisp Progress Bars: Board Trust & Wages/Transfer Budget */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2.5 border-t border-white/[0.08] tabular-nums">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[#9ca8ba]">Zaufanie zarządu</span>
              <span
                className={`font-bold ${
                  state.trust >= 60 ? 'text-emerald-400' : state.trust >= 35 ? 'text-amber-300' : 'text-red-400'
                }`}
              >
                {isNational && state.intl ? state.intl.fedTrust : state.trust}%
              </span>
            </div>
            <div className="h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${Math.max(0, Math.min(100, isNational && state.intl ? state.intl.fedTrust : state.trust))}%`,
                  backgroundColor:
                    (isNational && state.intl ? state.intl.fedTrust : state.trust) >= 60
                      ? '#10B981'
                      : (isNational && state.intl ? state.intl.fedTrust : state.trust) >= 35
                        ? '#f59e0b'
                        : '#ef4444',
                }}
              />
            </div>
          </div>

          {!isNational && (
            <button
              type="button"
              onClick={onOpenFinances}
              className="space-y-1 text-left group"
            >
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="text-[#9ca8ba] group-hover:text-white transition-colors truncate">
                  Płace {formatMoney(wages / 1000)}/{formatMoney(state.wageCap / 1000)}
                </span>
                <span className="font-bold text-[#A3E635] shrink-0">
                  Budżet {formatMoney(state.budget)}
                </span>
              </div>
              <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    wages > state.wageCap ? 'bg-red-500' : wageRatio > 85 ? 'bg-amber-400' : 'bg-[#A3E635]'
                  }`}
                  style={{ width: `${wageRatio}%` }}
                />
              </div>
            </button>
          )}
        </div>
      </section>

      {/* Filter, Sort & Section Headers */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 p-0.5 rounded-xl bg-[#131822] border border-white/10 overflow-x-auto no-scrollbar">
            {(
              [
                ['ALL', `Wszyscy (${squad.length})`],
                ['B', 'BR'],
                ['O', 'OBR'],
                ['P', 'POM'],
                ['N', 'NAP'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setPosFilter(id)}
                className={`h-8 px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  posFilter === id
                    ? 'bg-[#A3E635] text-[#0A0D12]'
                    : 'text-[#9ca8ba] hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowPresetsSheet(true)}
              className="h-9 px-2.5 rounded-xl bg-[#131822] hover:bg-[#1a2232] border border-[#A3E635]/40 text-[#A3E635] text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap transition-colors"
            >
              <Bookmark size={13} />
              <span>Składy{(state.lineupPresets?.length || 0) > 0 ? ` (${state.lineupPresets?.length})` : ''}</span>
            </button>
            <select
              aria-label="Sortuj kadrę"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="h-9 px-2.5 rounded-xl bg-[#131822] border border-white/10 text-xs text-[#f4f7f5] shrink-0"
            >
              <option value="pos">Pozycja</option>
              <option value="ovr">OVR ↓</option>
              <option value="goals">Gole ↓</option>
              <option value="assists">Asysty ↓</option>
              <option value="age">Wiek ↑</option>
              <option value="val">Wartość ↓</option>
            </select>
          </div>
        </div>
      </div>

      {/* 2. Superkickoff Player Data Table with Section Headers (ZERO Clipped Names) */}
      {(() => {
        const xiPlayers = filteredPlayers.filter((p) => xiSet.has(p.id));
        const benchPlayers = filteredPlayers.filter((p) => !xiSet.has(p.id) && benchSet.has(p.id));
        const otherPlayers = filteredPlayers.filter((p) => !xiSet.has(p.id) && !benchSet.has(p.id));

        const renderPlayerRow = (p: Player) => {
          const inXI = xiSet.has(p.id);
          const onBench = benchSet.has(p.id);
          const [ps1, ps2] = getPlayStyleBadges(p);
          const expiry = getContractExpiryLabel(p, state.season);
          const weeklyWage = p.wage ? `${Math.round(p.wage)} tys.` : `${Math.max(5, Math.round(p.o * 1.4))} tys.`;
          const fitness = p.f ?? 100;
          const fitnessColor =
            fitness >= 75 ? 'bg-[#10B981]' : fitness >= 50 ? 'bg-amber-400' : 'bg-red-500';

          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setPreviewPlayer(p)}
              className={`w-full px-3 sm:px-4 py-2.5 text-left transition-colors hover:bg-white/[0.04] ${
                inXI ? 'bg-[#A3E635]/[0.05]' : ''
              }`}
            >
              {/* Desktop & Tablet Crisp Table Row */}
              <div className="hidden md:grid md:grid-cols-[minmax(250px,2.2fr)_86px_82px_118px_98px_54px] items-center gap-2">
                {/* Face + Fitness + # + Flag + Full Name + 2 PlayStyle Badges */}
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="shrink-0 flex flex-col items-center gap-1">
                    <TablePlayerThumb player={p} clubId={state.club} />
                    <div className="w-10 h-1 rounded-full bg-white/10 overflow-hidden">
                      <div className={`h-full rounded-full ${fitnessColor}`} style={{ width: `${fitness}%` }} />
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center flex-wrap gap-x-1.5 gap-y-0.5">
                      <span className="text-xs font-bold text-[#A3E635] tabular-nums">#{p.num}</span>
                      <span className="text-xs leading-none">{getNationFlag(p.nat)}</span>
                      <span className="text-sm font-semibold text-[#f4f7f5] leading-tight">
                        {p.n}
                      </span>
                      {inXI && (
                        <span className="px-1.5 py-[1px] rounded bg-[#A3E635] text-[#0A0D12] text-[9px] font-bold">
                          XI
                        </span>
                      )}
                      {!inXI && onBench && (
                        <span className="px-1.5 py-[1px] rounded bg-sky-500/20 text-sky-300 text-[9px] font-semibold">
                          Ławka
                        </span>
                      )}
                      {p.inj > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-red-400 bg-red-500/15 px-1.5 py-0.5 rounded-md" title={`Kontuzja: ${p.inj} kolejek`}>
                          <BriefcaseMedical size={11} />
                          {p.inj}t
                        </span>
                      )}
                      {(p.susp || 0) > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-400 bg-amber-500/15 px-1.5 py-0.5 rounded-md" title={`Zawieszenie za kartki: ${p.susp} kolejek`}>
                          🟨 {p.susp}t
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 mt-1">
                      <span className="px-1.5 py-[1px] rounded bg-white/8 border border-white/12 text-[9px] font-bold text-[#A3E635]">
                        {ps1}
                      </span>
                      <span className="px-1.5 py-[1px] rounded bg-white/8 border border-white/12 text-[9px] font-bold text-[#cbd5e1]">
                        {ps2}
                      </span>
                      {p.loanBackTo && (
                        <span className="px-1.5 py-[1px] rounded bg-sky-500/20 text-sky-300 text-[9px] font-semibold">
                          Wypoż.
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Season Stats: Goals & Assists */}
                <div className="flex items-center justify-center gap-2 text-xs tabular-nums">
                  <span className="inline-flex items-center gap-0.5 text-[#f4f7f5]">
                    <SoccerBallIcon className="text-[#A3E635]" />
                    {p.goals || 0}
                  </span>
                  <span className="inline-flex items-center gap-0.5 text-[#cbd5e1]">
                    <Footprints size={11} className="text-sky-400" />
                    {p.assists || 0}
                  </span>
                </div>

                {/* Position & Preferred Foot */}
                <div className="flex flex-col items-center gap-0.5 tabular-nums">
                  <span
                    className={`px-1.5 py-[1px] rounded border text-[10px] font-bold leading-tight ${getPosLineBadgeClass(p)}`}
                  >
                    {getShortPosCode(p)}
                  </span>
                  <span className="text-[10px] text-[#8f9db2] font-semibold">
                    {getFootCode(p)}
                  </span>
                </div>

                {/* Contract: Wage & Expiry */}
                <div className="text-right tabular-nums leading-tight">
                  <div className="text-xs font-medium text-[#e2e8f0]">{weeklyWage}/t</div>
                  <div
                    className={`text-[10px] font-semibold mt-0.5 ${
                      expiry.isExpiring ? 'text-red-400' : 'text-[#8f9db2]'
                    }`}
                  >
                    {expiry.text}
                  </div>
                </div>

                {/* Age & Market Value */}
                <div className="text-right tabular-nums leading-tight">
                  <div className="text-xs text-[#9ca8ba]">{p.a} l.</div>
                  <div className="text-xs font-bold text-[#A3E635] mt-0.5">
                    {formatMoney(playerValue(p))}
                  </div>
                </div>

                {/* OVR Circle */}
                <div className="flex flex-col items-center gap-0.5">
                  <div
                    className={`w-10 h-10 rounded-full border font-display text-xl grid place-items-center tabular-nums ${getOvrCircleClass(p.o)}`}
                  >
                    {p.o}
                  </div>
                  <FormArrowBadge p={p} compact />
                </div>
              </div>

              {/* Mobile Compact Zero-Clipping Superkickoff Row */}
              <div className="flex md:hidden items-start gap-2.5">
                <div className="shrink-0 flex flex-col items-center gap-1">
                  <TablePlayerThumb player={p} clubId={state.club} />
                  <div className="w-10 h-1 rounded-full bg-white/10 overflow-hidden">
                    <div className={`h-full rounded-full ${fitnessColor}`} style={{ width: `${fitness}%` }} />
                  </div>
                </div>
                <div className="flex-1 min-w-0 space-y-1">
                  {/* Line 1: # + Flag + FULL Player Name (never truncated!) + XI Badge + Injuries / Cards */}
                  <div className="flex items-center flex-wrap gap-x-1.5 gap-y-0.5">
                    <span className="text-xs font-bold text-[#A3E635] tabular-nums">#{p.num}</span>
                    <span className="text-xs leading-none">{getNationFlag(p.nat)}</span>
                    <span className="text-[13.5px] font-semibold text-[#f4f7f5] leading-tight break-words">
                      {p.n}
                    </span>
                    {inXI && (
                      <span className="px-1.5 py-[1px] rounded bg-[#A3E635] text-[#0A0D12] text-[9px] font-bold">
                        XI
                      </span>
                    )}
                    {p.inj > 0 && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-red-400 bg-red-500/15 px-1 py-0.5 rounded-md" title={`Kontuzja: ${p.inj} kolejek`}>
                        <BriefcaseMedical size={10} />
                        {p.inj}t
                      </span>
                    )}
                    {(p.susp || 0) > 0 && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-400 bg-amber-500/15 px-1 py-0.5 rounded-md" title={`Zawieszenie za kartki: ${p.susp} kolejek`}>
                        🟨 {p.susp}t
                      </span>
                    )}
                  </div>

                  {/* Line 2: 2 PlayStyle Badges + Pos/Foot + Goals/Assists */}
                  <div className="flex items-center flex-wrap gap-x-1.5 gap-y-1 text-[10px] tabular-nums">
                    <span className="px-1.5 py-[1px] rounded bg-white/8 border border-white/12 font-bold text-[#A3E635]">
                      {ps1}
                    </span>
                    <span className="px-1.5 py-[1px] rounded bg-white/8 border border-white/12 font-bold text-[#cbd5e1]">
                      {ps2}
                    </span>
                    <span
                      className={`px-1.5 py-[1px] rounded border font-bold ${getPosLineBadgeClass(p)}`}
                    >
                      {getShortPosCode(p)}/{getFootCode(p)}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-[#f4f7f5]">
                      <SoccerBallIcon className="text-[#A3E635]" />
                      {p.goals || 0}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-[#cbd5e1]">
                      <Footprints size={10} className="text-sky-400" />
                      {p.assists || 0}
                    </span>
                  </div>

                  {/* Line 3: Contract Wage/Expiry + Age + Exact Market Value */}
                  <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-[10.5px] tabular-nums leading-tight">
                    <span className="text-[#cbd5e1]">{weeklyWage}/t</span>
                    <span className={expiry.isExpiring ? 'text-red-400 font-bold' : 'text-[#8f9db2]'}>
                      {expiry.text}
                    </span>
                    <span className="text-[#9ca8ba]">{p.a} l.</span>
                    <span className="text-[#A3E635] font-bold">
                      {formatMoney(playerValue(p))}
                    </span>
                  </div>
                </div>

                {/* Right: Prominent Colored OVR Circle */}
                <div className="flex flex-col items-center gap-0.5 shrink-0 pt-0.5">
                  <div
                    className={`w-10 h-10 rounded-full border font-display text-xl grid place-items-center tabular-nums ${getOvrCircleClass(p.o)}`}
                  >
                    {p.o}
                  </div>
                  <FormArrowBadge p={p} compact />
                </div>
              </div>
            </button>
          );
        };

        return (
          <section className="space-y-4">
            {xiPlayers.length > 0 && (
              <div className="fc-card rounded-2xl overflow-hidden space-y-1">
                <div className="px-4 py-2 bg-[#0A0D12]/80 border-b border-white/10 text-[11px] font-bold uppercase tracking-wider text-[#A3E635] flex items-center justify-between">
                  <span>Wyjściowa XI ({xiPlayers.length})</span>
                </div>
                <div className="divide-y divide-white/[0.06]">{xiPlayers.map(renderPlayerRow)}</div>
              </div>
            )}

            {benchPlayers.length > 0 && (
              <div className="fc-card rounded-2xl overflow-hidden space-y-1">
                <div className="px-4 py-2 bg-[#0A0D12]/80 border-b border-white/10 text-[11px] font-bold uppercase tracking-wider text-sky-300 flex items-center justify-between">
                  <span>Ławka rezerwowych ({benchPlayers.length})</span>
                </div>
                <div className="divide-y divide-white/[0.06]">{benchPlayers.map(renderPlayerRow)}</div>
              </div>
            )}

            {otherPlayers.length > 0 && (
              <div className="fc-card rounded-2xl overflow-hidden space-y-1">
                <div className="px-4 py-2 bg-[#0A0D12]/80 border-b border-white/10 text-[11px] font-bold uppercase tracking-wider text-[#9ca8ba] flex items-center justify-between">
                  <span>Pozostali zawodnicy ({otherPlayers.length})</span>
                </div>
                <div className="divide-y divide-white/[0.06]">{otherPlayers.map(renderPlayerRow)}</div>
              </div>
            )}
          </section>
        );
      })()}

      {/* 3. Fixed Bottom Action Bar (Superkickoff Style: Menu | Taktyka | Graj) */}
      <div
        className="fixed bottom-0 inset-x-0 z-30 bg-[#0A0D12]/95 backdrop-blur-md border-t border-white/12 px-3 sm:px-6 pt-2"
        style={{ paddingBottom: 'calc(0.5rem + env(safe-area-inset-bottom, 0px))' }}
      >
        <div className="max-w-[1360px] mx-auto grid grid-cols-[auto_1fr_1.15fr] items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => setShowQuickMenu(true)}
            className="h-12 px-3.5 rounded-2xl bg-[#131822] hover:bg-[#1a2232] border border-white/12 text-[#f4f7f5] flex items-center justify-center gap-1.5 text-xs font-semibold shrink-0"
          >
            <Menu size={17} />
            <span className="hidden sm:inline">Menu</span>
          </button>

          <button
            type="button"
            onClick={() => setShowTacticsModal(true)}
            className="h-12 px-3 rounded-2xl bg-[#131822] hover:bg-[#1b2434] border border-[#A3E635]/45 text-[#A3E635] font-display text-base sm:text-lg tracking-wide flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap overflow-hidden text-ellipsis"
          >
            <SlidersHorizontal size={16} className="shrink-0" />
            <span className="whitespace-nowrap">Taktyka {state.form}</span>
          </button>

          <button
            type="button"
            disabled={!isNational && fixture !== null && readyCount < 11}
            onClick={handlePlay}
            className="h-12 px-4 rounded-2xl bg-gradient-to-r from-[#A3E635] to-[#10B981] hover:brightness-105 disabled:opacity-40 text-[#0A0D12] font-display text-xl sm:text-2xl tracking-wide flex items-center justify-center gap-2 shadow-lg transition-transform active:scale-[0.98]"
          >
            <Play size={18} fill="currentColor" />
            <span>Graj</span>
          </button>
        </div>
      </div>

      {/* Quick Actions Drawer (Bottom Bar Left Button) */}
      <BottomSheet
        open={showQuickMenu}
        title="Szybkie akcje"
        ariaLabel="Szybkie akcje"
        onClose={() => setShowQuickMenu(false)}
      >
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              const activeSlot = getActiveSlotId();
              saveCareerState(activeSlot, state);
              setQuickSaveToast(`Zapisano w slocie ${activeSlot}!`);
              window.setTimeout(() => setQuickSaveToast(null), 3000);
            }}
            className="h-12 px-3 rounded-xl bg-[#A3E635]/15 border border-[#A3E635]/40 text-[#A3E635] text-xs font-bold flex items-center justify-between gap-2 col-span-2"
          >
            <div className="flex items-center gap-2">
              <Save size={16} />
              <span>Zapisz grę</span>
            </div>
            {quickSaveToast && (
              <span className="text-[11px] text-emerald-400 font-semibold">{quickSaveToast}</span>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              const nextXI = bestXI(squad, state.form);
              const nextState: CareerState = { ...state, xi: nextXI };
              onChange({ ...nextState, bench: fitBench(nextState) });
              setShowQuickMenu(false);
            }}
            className="h-12 px-3 rounded-xl bg-white/8 border border-white/12 text-[#f4f7f5] text-xs font-bold flex items-center gap-2"
          >
            <Zap size={16} className="text-[#A3E635]" />
            Najlepsza 11
          </button>
          <button
            type="button"
            onClick={() => {
              setShowQuickMenu(false);
              setShowPresetsSheet(true);
            }}
            className="h-12 px-3 rounded-xl bg-white/8 border border-white/12 text-[#f4f7f5] text-xs font-bold flex items-center gap-2"
          >
            <Bookmark size={16} className="text-[#A3E635]" />
            Składy ({state.lineupPresets?.length || 0})
          </button>
          <button
            type="button"
            onClick={() => {
              setShowQuickMenu(false);
              onOpenKits();
            }}
            className="h-12 px-3 rounded-xl bg-white/8 border border-white/12 text-[#f4f7f5] text-xs font-semibold flex items-center gap-2"
          >
            <Shirt size={16} className="text-[#A3E635]" />
            Stroje klubowe
          </button>
          <button
            type="button"
            onClick={() => {
              setShowQuickMenu(false);
              onOpenAcademy();
            }}
            className="h-12 px-3 rounded-xl bg-white/8 border border-white/12 text-[#f4f7f5] text-xs font-semibold flex items-center gap-2"
          >
            <GraduationCap size={16} className="text-emerald-400" />
            Akademia ({state.youth.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setShowQuickMenu(false);
              onOpenSocial();
            }}
            className="h-12 px-3 rounded-xl bg-white/8 border border-white/12 text-[#f4f7f5] text-xs font-semibold flex items-center gap-2"
          >
            <MessageSquare size={16} className="text-sky-400" />
            Social i Prasa
          </button>
          {onOpenNational && (
            <button
              type="button"
              onClick={() => {
                setShowQuickMenu(false);
                onOpenNational();
              }}
              className="h-12 px-3 rounded-xl bg-white/8 border border-white/12 text-[#f4f7f5] text-xs font-semibold flex items-center gap-2"
            >
              <Trophy size={16} className="text-amber-300" />
              Kadra narodowa
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setShowQuickMenu(false);
              onOpenMenu();
            }}
            className="h-12 px-3 rounded-xl bg-white/8 border border-white/12 text-[#f4f7f5] text-xs font-semibold flex items-center gap-2"
          >
            <ClipboardList size={16} className="text-[#cbd5e1]" />
            Biuro i zapis
          </button>
        </div>
      </BottomSheet>

      {/* Full Interactive Tactical Board Drawer (preserves 100% Freeform Drag&Drop, Presets, Instructions, Pressing & Position Training) */}
      <BottomSheet
        open={showTacticsModal}
        title="Tablica Taktyczna i Polecenia"
        ariaLabel="Tablica Taktyczna i Polecenia"
        maxWidthClass="max-w-5xl"
        onClose={() => setShowTacticsModal(false)}
        footer={
          <button
            type="button"
            onClick={() => setShowTacticsModal(false)}
            className="w-full h-12 rounded-xl bg-gradient-to-r from-[#A3E635] to-[#10B981] hover:brightness-105 text-[#0A0D12] font-display text-lg tracking-wide flex items-center justify-center gap-2 shadow-lg"
          >
            Zastosuj taktykę i wróć do składu
          </button>
        }
      >
        <SquadView
          state={state}
          onChange={onChange}
          onSell={onSell}
          windowOpen={windowOpen}
          onStartMatch={(fx) => {
            setShowTacticsModal(false);
            onStartMatch(fx);
          }}
          onStartIntlMatch={
            onStartIntlMatch
              ? () => {
                  setShowTacticsModal(false);
                  onStartIntlMatch();
                }
              : undefined
          }
        />
      </BottomSheet>

      {/* Player Detail Sheet */}
      <PlayerDetailSheet
        player={previewPlayer}
        clubId={state.club}
        onClose={() => setPreviewPlayer(null)}
        instructions={
          previewPlayer ? state.playerInstructions?.[previewPlayer.id] || [] : undefined
        }
        onChangeInstructions={
          previewPlayer
            ? (ids) => updatePlayerInstructions(previewPlayer.id, ids)
            : undefined
        }
        onStartPosTraining={
          previewPlayer
            ? (targetPos) => {
                const updatedSquad = squad.map((x) =>
                  x.id === previewPlayer.id ? startPositionTraining(x, targetPos) : x
                );
                const updatedPlayer = updatedSquad.find((x) => x.id === previewPlayer.id) || null;
                onChange({ ...state, squads: { ...state.squads, [state.club]: updatedSquad } });
                setPreviewPlayer(updatedPlayer);
              }
            : undefined
        }
        onCancelPosTraining={
          previewPlayer
            ? () => {
                const updatedSquad = squad.map((x) =>
                  x.id === previewPlayer.id ? cancelPositionTraining(x) : x
                );
                const updatedPlayer = updatedSquad.find((x) => x.id === previewPlayer.id) || null;
                onChange({ ...state, squads: { ...state.squads, [state.club]: updatedSquad } });
                setPreviewPlayer(updatedPlayer);
              }
            : undefined
        }
        actions={
          previewPlayer ? (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-2">
                {!benchSet.has(previewPlayer.id) && !previewPlayer.inj && !previewPlayer.susp && (
                  <button
                    type="button"
                    onClick={() => {
                      movePlayerToBench(previewPlayer);
                      setPreviewPlayer(null);
                    }}
                    className="flex-1 h-10 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-[#f4f7f5]"
                  >
                    {xiSet.has(previewPlayer.id) ? 'Przenieś na ławkę' : 'Wstaw na ławkę'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setNumEditPlayer(previewPlayer);
                    setPreviewPlayer(null);
                  }}
                  className="h-10 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-[#f4f7f5] flex items-center gap-1"
                >
                  <Hash size={13} />
                  #{previewPlayer.num}
                </button>
                {!isNational && previewPlayer.loanFrom && previewPlayer.loanBuyOption && (
                  <button
                    type="button"
                    disabled={state.budget < previewPlayer.loanBuyOption}
                    onClick={() => {
                      const next = exerciseLoanBuyOption(state, previewPlayer.id);
                      if (next) onChange(next);
                      setPreviewPlayer(null);
                    }}
                    className="flex-1 h-10 px-3 rounded-xl bg-emerald-500 text-[#0A0D12] text-xs font-bold disabled:opacity-40"
                  >
                    Wykup ({formatMoney(previewPlayer.loanBuyOption)})
                  </button>
                )}
                {!isNational && !previewPlayer.loanFrom && (
                  <button
                    type="button"
                    onClick={() => {
                      setRenewTarget(previewPlayer);
                      setPreviewPlayer(null);
                    }}
                    className={`flex-1 h-10 px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 border transition-colors ${
                      (previewPlayer.contractYears ?? 3) <= 1
                        ? 'bg-[#A3E635] text-[#0A0D12] border-[#A3E635]'
                        : 'bg-[#10B981]/15 hover:bg-[#10B981]/25 text-[#6ee7b7] border-[#10B981]/45'
                    }`}
                  >
                    <FileSignature size={14} />
                    Przedłuż kontrakt
                  </button>
                )}
                {!isNational && (
                  <button
                    type="button"
                    onClick={() => {
                      setSellTarget(previewPlayer);
                      setPreviewPlayer(null);
                    }}
                    className="flex-1 h-10 px-3 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-semibold"
                  >
                    Wystaw / Sprzedaj
                  </button>
                )}
              </div>
              {!isNational && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onChange(togglePlayerListing(state, previewPlayer.id, 'transfer'));
                      setPreviewPlayer(null);
                    }}
                    className="flex-1 h-9 rounded-xl bg-white/6 hover:bg-white/12 text-[11px] text-[#cbd5e1]"
                  >
                    {previewPlayer.transferListed ? 'Zdejmij z listy transf.' : 'Lista transferowa'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onChange(togglePlayerListing(state, previewPlayer.id, 'loan'));
                      setPreviewPlayer(null);
                    }}
                    className="flex-1 h-9 rounded-xl bg-white/6 hover:bg-white/12 text-[11px] text-[#cbd5e1]"
                  >
                    {previewPlayer.loanListed ? 'Zdejmij z listy wypoż.' : 'Lista wypożyczeń'}
                  </button>
                </div>
              )}
            </div>
          ) : undefined
        }
      />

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

      {/* Quick Shirt Number Picker */}
      <BottomSheet
        open={Boolean(numEditPlayer)}
        title={numEditPlayer ? `Numer koszulki: ${numEditPlayer.n}` : 'Numer'}
        ariaLabel="Wybór numeru koszulki"
        onClose={() => setNumEditPlayer(null)}
      >
        {numEditPlayer && (
          <div className="grid grid-cols-6 gap-2">
            {Array.from({ length: 36 }, (_, i) => i + 1).map((n) => {
              const taken = squad.find((x) => x.num === n && x.id !== numEditPlayer.id);
              const active = numEditPlayer.num === n;
              return (
                <button
                  key={n}
                  type="button"
                  onClick={() => {
                    const nextSquad = setPlayerNumber(squad, numEditPlayer.id, n);
                    onChange({
                      ...state,
                      squads: { ...state.squads, [state.club]: nextSquad },
                    });
                    setNumEditPlayer(null);
                  }}
                  className={`h-10 rounded-xl border text-sm font-display tabular-nums ${
                    active
                      ? 'bg-[#A3E635] border-[#A3E635] text-[#0A0D12]'
                      : taken
                        ? 'bg-white/5 border-white/10 text-[#6b7688]'
                        : 'bg-[#131822] border-white/15 text-[#f4f7f5] hover:border-[#A3E635]'
                  }`}
                >
                  {n}
                </button>
              );
            })}
          </div>
        )}
      </BottomSheet>

      <LineupPresetsSheet
        open={showPresetsSheet}
        state={state}
        onChange={onChange}
        onClose={() => setShowPresetsSheet(false)}
      />

      {renewTarget && (
        <ContractRenewalSheet
          key={`renew-${renewTarget.id}-${state.round}`}
          open
          state={state}
          player={squad.find((x) => x.id === renewTarget.id) || renewTarget}
          onChangeState={onChange}
          onClose={() => setRenewTarget(null)}
        />
      )}
    </div>
  );
}
