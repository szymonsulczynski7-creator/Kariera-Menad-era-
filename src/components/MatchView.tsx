import { useCallback, useEffect, useRef, useState } from 'react';
import type { MouseEvent as ReactMouseEvent, TouchEvent as ReactTouchEvent } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  Clock,
  FastForward,
  Flag,
  Flame,
  GripVertical,
  MessageSquare,
  Pause,
  Play,
  Shield,
  ShieldAlert,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CLUBS, POS_LABEL, PRESETS, TACKLE_LABELS, shortPlayerName } from '../game/data';
import { playSfx } from '../game/audio';
import { STADIUM_BANNER_SRC, applyTeamTalk, fitBench, scoreOf, stepMatch } from '../game/engine';
import { simulatePenaltyShootout } from '../game/nations';
import type {
  CareerState,
  CommandKey,
  MatchEvent,
  MatchState,
  MatchViewMode,
  PresetStyle,
  TeamTalkKey,
} from '../game/types';
import { ClubBadge } from './ClubBadge';
import { FormArrowBadge, MomentumBadge } from './MomentumBadge';
import { PitchCanvas } from './PitchCanvas';

interface MatchViewProps {
  state: CareerState;
  onUpdateState: (next: CareerState) => void;
  match: MatchState;
  onUpdateMatch: (next: MatchState) => void;
  onFinish: (home: string, away: string, ev: MatchEvent[], match: MatchState) => void;
}

const COMMANDS: Array<[CommandKey, string]> = [
  ['bus', 'Autobus (Obrona wyniku)'],
  ['all', 'Wszyscy do ataku (Va banque)'],
  ['time', 'Gra na czas / Uspokojenie tempa'],
  ['press', 'Gegenpressing'],
];

const STAT_ROWS: Array<['s' | 'c' | 'sp' | 'r' | 'y', string]> = [
  ['s', 'Strzały'],
  ['c', 'Celne'],
  ['sp', 'Spalone'],
  ['r', 'Rzuty rożne'],
  ['y', 'Żółte kartki'],
];

const TEAM_TALKS: Array<{ key: TeamTalkKey; title: string; desc: string }> = [
  {
    key: 'praise',
    title: 'Pochwal',
    desc: 'Podtrzymuje pewność siebie przy dobrym wyniku.',
  },
  {
    key: 'motivate',
    title: 'Zmotywuj',
    desc: 'Mocny impuls energii i agresywniejszy atak.',
  },
  {
    key: 'criticize',
    title: 'Krytykuj',
    desc: 'Ostra reakcja — działa najlepiej, gdy przegrywasz.',
  },
  {
    key: 'calm',
    title: 'Uspokój taktycznie',
    desc: 'Poprawia dyscyplinę i szczelność defensywy.',
  },
];

export function MatchView({
  state,
  onUpdateState,
  match,
  onUpdateMatch,
  onFinish,
}: MatchViewProps) {
  const [home, away] = match.teams;
  const [viewMode, setViewMode] = useState<MatchViewMode>('3d');
  const [running, setRunning] = useState(true);
  const [speedMs, setSpeedMs] = useState<600 | 300 | 140>(600);
  const [soundOn, setSoundOn] = useState(true);
  const [outId, setOutId] = useState<number | null>(null);
  const [inId, setInId] = useState<number | null>(null);
  const [subDrag, setSubDrag] = useState<{
    inPlayerId: number;
    x: number;
    y: number;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);
  const [hoverOutId, setHoverOutId] = useState<number | null>(null);

  const subDragRef = useRef(subDrag);
  subDragRef.current = subDrag;
  const hoverOutRef = useRef<number | null>(null);
  hoverOutRef.current = hoverOutId;
  const pitchHitTestRef = useRef<((clientX: number, clientY: number) => number | null) | null>(null);
  const registerHitTest = useCallback(
    (fn: ((clientX: number, clientY: number) => number | null) | null) => {
      pitchHitTestRef.current = fn;
    },
    []
  );

  const [goalBanner, setGoalBanner] = useState<{
    key: number;
    teamName: string;
    scorer: string;
    detail: string;
    color: string;
    min: number;
  } | null>(null);

  const prevEvCountRef = useRef(0);
  const goalTimerRef = useRef<number | null>(null);
  const homeScore = scoreOf(match.ev, home);
  const awayScore = scoreOf(match.ev, away);
  const isTied = homeScore === awayScore;
  const needsExtraTime = Boolean(match.isKnockout && match.min === 90 && isTied && !match.extraTime);
  const needsPenalties = Boolean(match.isKnockout && match.min >= 120 && isTied && !match.penalties);
  const halftime = match.min === 45 && !match.resumed;
  const ended = match.isKnockout
    ? Boolean((match.min === 90 && !isTied) || (match.min >= 120 && (!isTied || match.penalties)))
    : match.min >= 90;
  const me = match.isIntl ? home : state.club;
  const homeName = match.homeName || CLUBS[home]?.name || home;
  const awayName = match.awayName || CLUBS[away]?.name || away;
  const homeAbbr = match.homeAbbr || CLUBS[home]?.abbr || '';
  const awayAbbr = match.awayAbbr || CLUBS[away]?.abbr || '';
  const myPrimary = match.homeKit?.primary || CLUBS[me]?.primary || '#A3E635';
  const mySecondary = match.homeKit?.secondary || CLUBS[me]?.secondary || '#0A0D12';

  useEffect(() => {
    if (!running || ended || halftime || needsExtraTime || needsPenalties) return;
    const timer = window.setTimeout(() => {
      onUpdateMatch(stepMatch(state, match));
    }, speedMs);
    return () => window.clearTimeout(timer);
  }, [match, running, ended, halftime, needsExtraTime, needsPenalties, speedMs, state, onUpdateMatch]);

  useEffect(() => {
    return () => {
      if (goalTimerRef.current) window.clearTimeout(goalTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const newEvents = match.ev.slice(prevEvCountRef.current);
    prevEvCountRef.current = match.ev.length;

    const latestGoal = [...newEvents].reverse().find((e) => e.k === 'g');
    if (latestGoal && !match.penalties) {
      const scoringHome = latestGoal.t === home;
      const teamColor = scoringHome
        ? match.homeKit?.primary || CLUBS[home]?.primary || '#A3E635'
        : match.awayKit?.primary || CLUBS[away]?.primary || '#10B981';
      const scoringTeamSquad = state.squads[latestGoal.t] || [];
      const scorerObj = latestGoal.pid
        ? scoringTeamSquad.find((p) => p.id === latestGoal.pid)
        : undefined;
      const rawDetail = latestGoal.txt.replace(/^GOL!\s*/i, '');
      const scorerLabel = scorerObj ? shortPlayerName(scorerObj.n) : rawDetail.split('(')[0].trim();
      setGoalBanner({
        key: Date.now() + Math.random(),
        teamName: scoringHome ? homeName : awayName,
        scorer: scorerLabel,
        detail: rawDetail,
        color: teamColor,
        min: latestGoal.m,
      });
      if (goalTimerRef.current) window.clearTimeout(goalTimerRef.current);
      goalTimerRef.current = window.setTimeout(() => {
        setGoalBanner(null);
      }, 2000);
    }

    if (!soundOn) return;
    if (latestGoal) playSfx('goal');
    else if (newEvents.some((e) => e.k === 'r' || e.k === 'y')) playSfx('card');
    if (match.min === 45 && !match.resumed) playSfx('whistle');
    if (match.min === 90) playSfx('whistle');
  }, [match.ev.length, match.min, match.resumed, match.penalties, soundOn, home, away, homeName, awayName, match.homeKit, match.awayKit]);

  const squad = state.squads[me] || [];
  const onPitchIds = match.on[me] || [];
  const onList = squad.filter((p) => onPitchIds.includes(p.id));
  const matchdayBenchIds = new Set(match.isIntl ? squad.map((p) => p.id) : fitBench(state));
  const bench = squad
    .filter((p) => !onPitchIds.includes(p.id) && !match.off.includes(p.id) && !p.inj && !p.susp)
    .sort((a, b) => {
      const aBench = matchdayBenchIds.has(a.id) ? 0 : 1;
      const bBench = matchdayBenchIds.has(b.id) ? 0 : 1;
      return aBench - bBench || b.o - a.o;
    });

  const executeSub = useCallback(
    (targetOutId: number, targetInId: number) => {
      if (match.subs >= 5) return;
      const canOut =
        !match.off.includes(targetOutId) ||
        match.ev.some((e) => e.k === 'i' && e.pid === targetOutId);
      if (!canOut) return;
      const next = structuredClone(match);
      const j = next.on[me].indexOf(targetOutId);
      if (j < 0) return;
      const pIn = squad.find((x) => x.id === targetInId);
      const pOut = squad.find((x) => x.id === targetOutId);
      if (!pIn || !pOut) return;

      next.on[me][j] = targetInId;
      next.off.push(targetOutId);
      next.sta[targetInId] = pIn.f;
      next.subs++;
      next.ev.push({
        m: next.min,
        t: me,
        k: 'z',
        txt: `Zmiana: ${pIn.n} za ${pOut.n}`,
      });
      if (soundOn) playSfx('sub');
      onUpdateMatch(next);
      setOutId(null);
      setInId(null);
    },
    [match, me, squad, soundOn, onUpdateMatch]
  );

  const doSub = () => {
    if (outId === null || inId === null) return;
    executeSub(outId, inId);
  };

  const findLivePlayerAtPoint = useCallback((clientX: number, clientY: number): number | null => {
    // 1. Check live 2D/3D canvas player coordinates
    const hitCanvas = pitchHitTestRef.current?.(clientX, clientY);
    if (hitCanvas !== null && hitCanvas !== undefined) {
      if (!match.off.includes(hitCanvas)) return hitCanvas;
    }
    // 2. Check text-mode active player chips
    const nodes = document.querySelectorAll<HTMLElement>('[data-live-player]');
    let bestId: number | null = null;
    let bestDist = Infinity;
    nodes.forEach((el) => {
      const pid = Number(el.dataset.livePlayer);
      if (!Number.isInteger(pid) || match.off.includes(pid)) return;
      const r = el.getBoundingClientRect();
      if (
        clientX >= r.left - 8 &&
        clientX <= r.right + 8 &&
        clientY >= r.top - 8 &&
        clientY <= r.bottom + 8
      ) {
        const d = Math.hypot(clientX - (r.left + r.width / 2), clientY - (r.top + r.height / 2));
        if (d < bestDist) {
          bestDist = d;
          bestId = pid;
        }
      }
    });
    return bestId;
  }, [match.off]);

  const startSubDrag = (clientX: number, clientY: number, inPlayerId: number) => {
    if (match.subs >= 5 || ended) return;
    const next = {
      inPlayerId,
      x: clientX,
      y: clientY,
      startX: clientX,
      startY: clientY,
      moved: false,
    };
    subDragRef.current = next;
    setSubDrag(next);
    const hit = findLivePlayerAtPoint(clientX, clientY);
    hoverOutRef.current = hit;
    setHoverOutId(hit);
  };

  const handleSubTouchStart = (e: ReactTouchEvent, inPlayerId: number) => {
    const t = e.touches[0];
    if (!t) return;
    startSubDrag(t.clientX, t.clientY, inPlayerId);
  };

  const handleSubMouseDown = (e: ReactMouseEvent, inPlayerId: number) => {
    if (e.button !== 0) return;
    startSubDrag(e.clientX, e.clientY, inPlayerId);
  };

  useEffect(() => {
    if (!subDrag) return;
    const moveAt = (clientX: number, clientY: number) => {
      const prev = subDragRef.current;
      if (!prev) return;
      const moved = prev.moved || Math.hypot(clientX - prev.startX, clientY - prev.startY) > 6;
      const next = { ...prev, x: clientX, y: clientY, moved };
      subDragRef.current = next;
      setSubDrag(next);
      const hit = findLivePlayerAtPoint(clientX, clientY);
      hoverOutRef.current = hit;
      setHoverOutId(hit);
    };
    const finish = () => {
      const d = subDragRef.current;
      const outTarget = hoverOutRef.current;
      if (d && d.moved && outTarget !== null) {
        executeSub(outTarget, d.inPlayerId);
      }
      subDragRef.current = null;
      hoverOutRef.current = null;
      setSubDrag(null);
      setHoverOutId(null);
    };
    const onTouchMove = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!t) return;
      const d = subDragRef.current;
      if (d) {
        const dist = Math.hypot(t.clientX - d.startX, t.clientY - d.startY);
        if (d.moved || dist > 8) {
          if (e.cancelable) e.preventDefault();
        }
      }
      moveAt(t.clientX, t.clientY);
    };
    const onTouchEnd = () => finish();
    const onMouseMove = (e: MouseEvent) => moveAt(e.clientX, e.clientY);
    const onMouseUp = () => finish();

    document.addEventListener('touchmove', onTouchMove, { passive: false });
    document.addEventListener('touchend', onTouchEnd);
    document.addEventListener('touchcancel', onTouchEnd);
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);

    return () => {
      document.removeEventListener('touchmove', onTouchMove);
      document.removeEventListener('touchend', onTouchEnd);
      document.removeEventListener('touchcancel', onTouchEnd);
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    };
  }, [Boolean(subDrag), findLivePlayerAtPoint, executeSub]);

  const skipTo = () => {
    let next = match;
    const target = match.extraTime ? 120 : match.min < 45 ? 45 : 90;
    while (next.min < target) next = stepMatch(state, next);
    onUpdateMatch(next);
  };

  const handleStartExtraTime = () => {
    onUpdateMatch({
      ...match,
      extraTime: true,
      ev: [
        ...match.ev,
        { m: 90, t: me, k: 'z', txt: 'Remis po 90 minutach! Rozpoczynamy dogrywkę (2 × 15 min).' },
      ],
    });
    setRunning(true);
  };

  const handlePenaltyShootout = () => {
    const res = simulatePenaltyShootout(homeName, awayName, home, away);
    onUpdateMatch({
      ...match,
      penalties: res,
      ev: [
        ...match.ev,
        {
          m: 120,
          t: res.winner,
          k: 'g',
          txt: `Rzuty karne: ${homeName} ${res.home}:${res.away} ${awayName}!`,
        },
      ],
    });
  };

  const toggleCommand = (k: CommandKey, label: string) => {
    const active = match.cmd !== k;
    onUpdateMatch({
      ...match,
      cmd: active ? k : null,
      ev: [
        ...match.ev,
        {
          m: match.min,
          t: me,
          k: 'z',
          txt: active
            ? `Polecenie z ławki: ${label}`
            : 'Powrót do ustawionej taktyki',
        },
      ],
    });
  };

  const handleTalk = (key: TeamTalkKey) => {
    const res = applyTeamTalk(state, match, key);
    onUpdateState(res.state);
    onUpdateMatch(res.match);
  };

  const canSub =
    match.subs < 5 &&
    outId !== null &&
    inId !== null &&
    (!match.off.includes(outId) ||
      match.ev.some((e) => e.k === 'i' && e.pid === outId));

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 pt-[calc(1rem+env(safe-area-inset-top,0px))] pb-[calc(1.75rem+env(safe-area-inset-bottom,0px))] sm:py-6 space-y-4">
      {/* Live Scoreboard */}
      <section className="relative rounded-lg overflow-hidden border border-[#262e3d] bg-[#12161e]">
        <img
          src={STADIUM_BANNER_SRC}
          alt="Stadion podczas meczu"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-25"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.display = 'none';
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#090c10]/75 via-[#0e1218]/90 to-[#12161e]" />

        <div className="relative px-4 sm:px-6 py-4 sm:py-5">
          <div className="flex items-center justify-between text-xs text-[#a9b4c4] mb-3 gap-2">
            <span className="tabular-nums">
              {match.matchLabel ? `${match.matchLabel} · ` : ''}
              {ended
                ? match.penalties
                  ? `Koniec (karne ${match.penalties.home}:${match.penalties.away})`
                  : 'Koniec meczu'
                : needsExtraTime
                  ? 'Koniec 90\' — Dogrywka!'
                  : needsPenalties
                    ? 'Koniec 120\' — Rzuty karne!'
                    : halftime
                      ? 'Przerwa (45 min)'
                      : `${match.min}. minuta`}
            </span>
            <div className="flex items-center gap-2">
              {match.weather && (
                <span className="hidden md:inline text-[#7b8799]">
                  Pogoda:{' '}
                  <b className="text-[#d5dde8]">
                    {match.weather === 'rain'
                      ? 'Deszcz'
                      : match.weather === 'snow'
                        ? 'Śnieg'
                        : match.weather === 'sun'
                          ? 'Słońce'
                          : 'Wieczór'}
                  </b>
                  {' · '}
                </span>
              )}
              <span className="hidden sm:inline">
                Rywal gra: <b className="text-[#f4f7f5]">{match.oppStyle}</b>
              </span>
              <button
                type="button"
                aria-label={soundOn ? 'Wycisz dźwięk' : 'Włącz dźwięk'}
                onClick={() => setSoundOn((v) => !v)}
                className="w-8 h-8 rounded-lg bg-[#1d2432]/80 hover:bg-[#263042] grid place-items-center text-[#d5dde8]"
              >
                {soundOn ? <Volume2 size={15} /> : <VolumeX size={15} />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-around gap-3">
            <div className="flex-1 flex flex-col items-center text-center min-w-0">
              <ClubBadge id={home} custom={home === me && !match.isIntl ? state.crest : null} size={50} />
              <div className="font-semibold text-sm sm:text-base text-[#f4f7f5] mt-1.5 truncate max-w-full">
                {homeName}
              </div>
              {!match.isIntl && <MomentumBadge state={state} clubId={home} isHome align="center" />}
            </div>

            <div className="text-center shrink-0 px-2">
              <div className="font-display text-5xl sm:text-6xl text-[#f4f7f5] tabular-nums tracking-wide">
                {homeScore}:{awayScore}
              </div>
              {match.penalties && (
                <div className="text-xs font-bold text-[#A3E635] tabular-nums">
                  k. {match.penalties.home}:{match.penalties.away}
                </div>
              )}
            </div>

            <div className="flex-1 flex flex-col items-center text-center min-w-0">
              <ClubBadge id={away} custom={away === me && !match.isIntl ? state.crest : null} size={50} />
              <div className="font-semibold text-sm sm:text-base text-[#f4f7f5] mt-1.5 truncate max-w-full">
                {awayName}
              </div>
              {!match.isIntl && <MomentumBadge state={state} clubId={away} align="center" />}
            </div>
          </div>

          {/* Match timeline progress */}
          <div className="mt-4 h-1.5 rounded-full bg-[#1d2432] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#A3E635] transition-all duration-200"
              style={{ width: `${Math.min(100, (match.min / (match.extraTime ? 120 : 90)) * 100)}%` }}
            />
          </div>
          <div className="flex justify-between text-[11px] text-[#7b8799] mt-1 tabular-nums">
            <span>0'</span>
            <span>45'</span>
            <span>90'</span>
            {match.extraTime && <span>120'</span>}
          </div>
        </div>
      </section>

      {/* View Mode Switcher: Tekst / 2D / 3D */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div
          className="inline-flex items-center gap-1 p-1 bg-[#131822] border border-white/10 rounded-xl"
          role="tablist"
          aria-label="Widok meczu"
        >
          {(
            [
              ['3d', 'Kamera TV (2.5D)'],
              ['2d', 'Tablica 2D'],
              ['4d', '4D Kino'],
              ['text', 'Tekst'],
            ] as const
          ).map(([mKey, label]) => (
            <button
              key={mKey}
              type="button"
              role="tab"
              aria-selected={viewMode === mKey}
              onClick={() => setViewMode(mKey)}
              className={`h-9 px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                viewMode === mKey
                  ? 'bg-[#A3E635] text-[#07110b]'
                  : 'text-[#a9b4c4] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="text-xs text-[#a9b4c4] tabular-nums">
          Formacja: <b className="text-[#f4f7f5]">{state.form}</b> · Pressing:{' '}
          <b className="text-[#f4f7f5]">{state.ins[1]}/5</b>
          {state.tackle && state.tackle !== 'normal' && (
            <>
              {' · Odbiór: '}
              <b className={state.tackle === 'aggressive' ? 'text-amber-300' : 'text-[#f4f7f5]'}>
                {TACKLE_LABELS[state.tackle].label}
              </b>
            </>
          )}
          {state.offsideTrap && (
            <>
              {' · '}
              <b className="text-amber-300">Pułapka ofsajdowa</b>
            </>
          )}
          {match.cmd && (
            <>
              {' · '}
              <b className="text-[#A3E635]">
                {COMMANDS.find(([k]) => k === match.cmd)?.[1]}
              </b>
            </>
          )}
        </div>
      </div>

      {/* Live 2D / 3D Canvas Pitch + 2s GOL! Banner */}
      {viewMode !== 'text' && (
        <div className="relative">
          <PitchCanvas
            mode={viewMode}
            state={state}
            match={match}
            paused={!running || halftime || ended}
            highlightPlayerId={subDrag?.moved ? hoverOutId : null}
            showStaminaHint={Boolean(subDrag?.moved)}
            onRegisterHitTest={registerHitTest}
            onSwitchMode={setViewMode}
          />
          {goalBanner && (
            <div
              key={goalBanner.key}
              className="fc-goal-banner absolute inset-x-3 top-12 sm:top-14 z-20 pointer-events-none flex justify-center"
            >
              <div
                className="w-full max-w-md rounded-2xl bg-[#0A0D12]/94 border-2 px-5 py-3.5 shadow-2xl backdrop-blur-md flex items-center justify-between gap-3"
                style={{
                  borderColor: goalBanner.color,
                  backgroundImage: `linear-gradient(120deg, ${goalBanner.color}30 0%, rgba(10,13,18,0.95) 55%)`,
                  boxShadow: `0 12px 38px rgba(0,0,0,0.78), 0 0 32px ${goalBanner.color}66`,
                }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="w-3 h-12 rounded-full shrink-0"
                    style={{ backgroundColor: goalBanner.color }}
                  />
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2">
                      <span className="font-display text-3xl sm:text-4xl leading-none text-[#A3E635] tracking-wider">
                        GOL!
                      </span>
                      <span className="font-display text-xl sm:text-2xl leading-none text-[#f4f7f5] truncate">
                        {goalBanner.scorer}
                      </span>
                    </div>
                    <div className="text-[11px] sm:text-xs font-semibold text-[#cbd5e1] truncate mt-1">
                      {goalBanner.min}&apos; · {goalBanner.teamName}
                    </div>
                  </div>
                </div>
                <span className="font-display text-3xl text-[#f4f7f5] tabular-nums shrink-0">
                  {homeScore}:{awayScore}
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Live Contextual Commentary Ticker + On-the-Fly Quick Tactics directly beneath the pitch */}
      {!ended && (
        <section className="space-y-2.5">
          {match.ev.length > 0 && (() => {
            const latest = match.ev[match.ev.length - 1];
            const isGoal = latest.k === 'g';
            return (
              <div
                className={`rounded-xl px-3.5 py-2 border flex items-center gap-2.5 text-xs ${
                  isGoal
                    ? 'bg-[#12291c] border-[#A3E635]/65 text-[#f4f7f5]'
                    : 'bg-[#131822] border-white/10 text-[#d5dde8]'
                }`}
              >
                <span className="font-display text-sm text-[#A3E635] tabular-nums shrink-0">
                  {latest.m}'
                </span>
                <span className="flex-1 min-w-0 truncate font-medium">{latest.txt}</span>
                <span className="text-[10px] font-bold text-[#9ca8ba] shrink-0">
                  {latest.t === home ? homeAbbr : awayAbbr}
                </span>
              </div>
            );
          })()}

          <div className="bg-[#131822] border border-white/10 rounded-xl p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-bold text-[#f4f7f5]">
                Szybkie zmiany taktyki w locie
              </span>
              <span className="text-[#9ca8ba]">
                {match.cmd
                  ? COMMANDS.find(([k]) => k === match.cmd)?.[1]
                  : `Styl: ${state.style}`}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {(
                [
                  ['bus', 'Autobus (Obrona wyniku)', Shield],
                  ['all', 'Wszyscy do ataku (Va banque)', Flame],
                  ['time', 'Gra na czas / Uspokojenie', Clock],
                  ['press', 'Gegenpressing', Activity],
                ] as const
              ).map(([k, label, Icon]) => {
                const active = match.cmd === k;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => toggleCommand(k, label)}
                    className={`min-h-[40px] px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold flex items-center justify-center gap-1.5 text-center leading-tight transition-colors ${
                      active
                        ? k === 'all'
                          ? 'bg-rose-500 border-rose-400 text-white'
                          : k === 'bus'
                            ? 'bg-sky-400 border-sky-300 text-[#0A0D12]'
                            : 'bg-[#A3E635] border-[#A3E635] text-[#0A0D12]'
                        : 'bg-[#0A0D12]/70 border-white/10 text-[#d5dde8] hover:border-white/25 hover:text-white'
                    }`}
                  >
                    <Icon size={13} className="shrink-0" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Active XI Drop Targets for Text Mode (or quick stamina view) */}
      {!ended && viewMode === 'text' && (
        <section className="bg-[#131822] border border-white/10 rounded-lg p-3 space-y-2">
          <div className="text-[11px] text-[#a9b4c4] flex items-center justify-between">
            <span>Na boisku (upuść rezerwowego na zmęczonego gracza)</span>
            <span className="tabular-nums text-[#7b8799]">{onList.filter((p) => !match.off.includes(p.id)).length} w grze</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {onList
              .filter((p) => !match.off.includes(p.id))
              .map((p) => {
                const sta = Math.round(match.sta[p.id] ?? p.f);
                const isHover = subDrag?.moved && hoverOutId === p.id;
                const staColor = sta >= 70 ? '#A3E635' : sta >= 50 ? '#f59e0b' : '#ef4444';
                return (
                  <button
                    key={p.id}
                    type="button"
                    data-live-player={p.id}
                    onClick={() => {
                      if (inId !== null) executeSub(p.id, inId);
                      else setOutId(p.id);
                    }}
                    className={`px-2.5 py-1.5 rounded-lg border text-left transition-all ${
                      isHover
                        ? 'bg-[#17261f] border-[#A3E635] ring-2 ring-[#A3E635]/50 scale-105'
                        : outId === p.id
                          ? 'bg-[#171f29] border-amber-400'
                          : 'bg-[#0d1118] border-[#262e3d]'
                    }`}
                  >
                    <div className="text-[11px] font-semibold text-[#f4f7f5] whitespace-nowrap">
                      #{p.num} {shortPlayerName(p.n)}
                    </div>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="h-1 w-10 rounded-full bg-[#1d2432] overflow-hidden">
                        <span
                          className="block h-full rounded-full"
                          style={{ width: `${sta}%`, backgroundColor: staColor }}
                        />
                      </span>
                      <span className="text-[10px] tabular-nums text-[#a9b4c4]">{sta}%</span>
                    </div>
                  </button>
                );
              })}
          </div>
        </section>
      )}

      {/* Live Drag-and-Drop Bench Strip directly under the pitch */}
      {!ended && (
        <section className="bg-[#131822] border border-white/10 rounded-lg p-3 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[#f4f7f5] flex items-center gap-1.5">
              <ArrowLeftRight size={14} className="text-[#A3E635]" />
              Ławka na żywo — przeciągnij na boisko
            </span>
            <span className="tabular-nums font-semibold text-[#A3E635]">
              Zmiany: {match.subs}/5
            </span>
          </div>

          {match.subs >= 5 ? (
            <p className="text-xs text-[#a9b4c4]">Wykorzystałeś limit 5 zmian w tym meczu.</p>
          ) : bench.length === 0 ? (
            <p className="text-xs text-[#a9b4c4]">Brak dostępnych rezerwowych.</p>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-1.5">
              {bench.slice(0, 9).map((p) => {
                const isDragging = subDrag?.moved && subDrag.inPlayerId === p.id;
                const isPicked = inId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onTouchStart={(e) => handleSubTouchStart(e, p.id)}
                    onMouseDown={(e) => handleSubMouseDown(e, p.id)}
                    onClick={() => {
                      if (subDrag?.moved) return;
                      if (outId !== null) executeSub(outId, p.id);
                      else setInId(inId === p.id ? null : p.id);
                    }}
                    className={`touch-none select-none min-w-0 flex items-center gap-1.5 px-2 py-2 rounded-xl border transition-all cursor-grab active:cursor-grabbing ${
                      isDragging
                        ? 'bg-[#17261f] border-[#A3E635] opacity-55 scale-95'
                        : isPicked
                          ? 'bg-[#17261f] border-[#A3E635] ring-2 ring-[#A3E635]/40'
                          : 'bg-[#0d1118] border-[#262e3d] hover:border-[#A3E635]/60'
                    }`}
                  >
                    <GripVertical size={12} className="text-[#7b8799] shrink-0 hidden sm:block" />
                    <span
                      className="font-display w-6 h-6 rounded-full grid place-items-center text-[11px] shrink-0 border"
                      style={{
                        backgroundColor: myPrimary,
                        borderColor: mySecondary,
                        color: '#fff',
                        textShadow: '0 1px 2px #000',
                      }}
                    >
                      {p.num}
                    </span>
                    <div className="text-left min-w-0 flex-1">
                      <div className="text-[11px] font-semibold text-[#f4f7f5] truncate leading-tight">
                        {shortPlayerName(p.n)}
                      </div>
                      <div className="text-[9px] text-[#a9b4c4] tabular-nums truncate flex items-center gap-0.5">
                        <span>{POS_LABEL[p.p]} · {p.o}</span>
                        <FormArrowBadge p={p} compact />
                        <span>· {p.f}%</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {subDrag?.moved && (
            <p className="text-[11px] text-[#A3E635] text-center font-medium">
              {hoverOutId !== null
                ? `Upuść, aby zmienić za ${shortPlayerName(squad.find((x) => x.id === hoverOutId)?.n || '')} (${Math.round(match.sta[hoverOutId] ?? 100)}%)`
                : 'Przeciągnij na zawodnika swojej drużyny na boisku'}
            </p>
          )}
        </section>
      )}

      {/* Halftime Team Talk (45') */}
      {halftime && (
        <section className="bg-[#12161e] border border-[#A3E635] rounded-lg p-5 space-y-3">
          <div className="flex items-center gap-2 text-[#f4f7f5]">
            <MessageSquare size={18} className="text-[#A3E635]" />
            <h3 className="font-display text-2xl">Rozmowa w szatni (45')</h3>
          </div>
          {match.talkDone ? (
            <p className="text-sm text-[#d5dde8]">{match.talkMsg}</p>
          ) : (
            <>
              <p className="text-sm text-[#a9b4c4]">
                Wybierz komunikat do drużyny przed drugą połową. Wpływa na morale i grę po przerwie.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {TEAM_TALKS.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => handleTalk(t.key)}
                    className="rounded-xl p-3 text-left bg-[#191f2a] hover:bg-[#232d3f] border border-[#2f384a] hover:border-[#A3E635] transition-colors"
                  >
                    <div className="font-semibold text-sm text-[#f4f7f5]">{t.title}</div>
                    <div className="text-xs text-[#a9b4c4] mt-1 leading-snug">{t.desc}</div>
                  </button>
                ))}
              </div>
            </>
          )}
        </section>
      )}

      {/* Penalty Shootout Summary */}
      {match.penalties && (
        <section className="bg-[#12161e] border border-[#A3E635]/60 rounded-lg p-5 space-y-2.5">
          <h3 className="font-display text-2xl text-[#A3E635]">
            Seria rzutów karnych: {homeName} {match.penalties.home}:{match.penalties.away} {awayName}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-[#d5dde8]">
            {match.penalties.log.map((line, i) => (
              <div key={i} className="px-2.5 py-1.5 rounded bg-[#0d1118] border border-[#262e3d]">
                {line}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Match Controls */}
      {ended ? (
        <button
          type="button"
          onClick={() => onFinish(home, away, match.ev, match)}
          className="w-full h-12 rounded-xl bg-[#A3E635] hover:bg-[#5cff9d] text-[#07110b] font-semibold text-base transition-colors"
        >
          {match.isIntl ? 'Zapisz wynik i wróć do kadry' : 'Zapisz wynik i wróć do biura'}
        </button>
      ) : needsExtraTime ? (
        <button
          type="button"
          onClick={handleStartExtraTime}
          className="w-full h-12 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#07110b] font-bold text-base transition-colors"
        >
          Remis po 90' — Rozegraj dogrywkę (30')
        </button>
      ) : needsPenalties ? (
        <button
          type="button"
          onClick={handlePenaltyShootout}
          className="w-full h-12 rounded-xl bg-[#A3E635] hover:bg-[#5cff9d] text-[#07110b] font-bold text-base transition-colors"
        >
          Remis po 120' — Seria rzutów karnych!
        </button>
      ) : (
        <div className="flex flex-wrap gap-2 items-center">
          <button
            type="button"
            onClick={() => {
              if (halftime) {
                onUpdateMatch({ ...match, resumed: true });
                setRunning(true);
              } else {
                setRunning((v) => !v);
              }
            }}
            className="flex-1 min-w-[140px] h-11 px-4 rounded-xl bg-[#A3E635] hover:bg-[#5cff9d] text-[#07110b] font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            {halftime ? (
              <>
                <Play size={16} fill="currentColor" />
                Rozpocznij drugą połowę
              </>
            ) : running ? (
              <>
                <Pause size={16} fill="currentColor" />
                Pauza
              </>
            ) : (
              <>
                <Play size={16} fill="currentColor" />
                Wznów
              </>
            )}
          </button>

          {!halftime && (
            <button
              type="button"
              onClick={skipTo}
              className="flex-1 min-w-[140px] h-11 px-4 rounded-xl bg-[#1d2432] hover:bg-[#263042] text-[#f4f7f5] font-medium text-sm flex items-center justify-center gap-2 transition-colors"
            >
              <FastForward size={16} />
              {match.min < 45 ? 'Do przerwy' : 'Do końca'}
            </button>
          )}

          <div className="flex items-center gap-1 p-1 bg-[#131822] border border-white/10 rounded-xl shrink-0">
            {(
              [
                [600, '1x'],
                [300, '2x'],
                [140, '4x'],
              ] as const
            ).map(([ms, label]) => (
              <button
                key={ms}
                type="button"
                onClick={() => setSpeedMs(ms)}
                className={`h-8 px-2.5 rounded-lg text-xs font-semibold tabular-nums transition-colors ${
                  speedMs === ms
                    ? 'bg-[#A3E635] text-[#07110b]'
                    : 'text-[#a9b4c4] hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main Match Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-5">
          {/* Stats */}
          <div className="bg-[#131822] border border-white/10 rounded-lg p-5 space-y-3">
            <h3 className="font-display text-xl text-[#f4f7f5]">Statystyki meczu</h3>
            {STAT_ROWS.map(([key, label]) => {
              const hv = match.st[home][key];
              const av = match.st[away][key];
              const sum = hv + av;
              const hPct = sum === 0 ? 50 : Math.round((hv / sum) * 100);
              return (
                <div key={key} className="space-y-1">
                  <div className="flex justify-between text-xs tabular-nums">
                    <b className="text-[#f4f7f5] w-8">{hv}</b>
                    <span className="text-[#a9b4c4]">{label}</span>
                    <b className="text-[#f4f7f5] w-8 text-right">{av}</b>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#1d2432] overflow-hidden flex">
                    <div
                      className="h-full bg-[#A3E635] transition-all duration-300"
                      style={{ width: `${hPct}%` }}
                    />
                    <div
                      className="h-full bg-[#3f4b5e] transition-all duration-300"
                      style={{ width: `${100 - hPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Commentary Feed */}
          <div className="bg-[#131822] border border-white/10 rounded-lg p-5 space-y-3">
            <h3 className="font-display text-xl text-[#f4f7f5]">Relacja minuta po minucie</h3>
            {match.ev.length === 0 ? (
              <p className="text-sm text-[#a9b4c4]">Sędzia rozpoczyna spotkanie.</p>
            ) : (
              <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-1">
                {[...match.ev].reverse().map((ev, i) => {
                  const isGoal = ev.k === 'g';
                  const isRed = ev.k === 'r';
                  const isYellow = ev.k === 'y';
                  const isInj = ev.k === 'i';
                  const isSub = ev.k === 'z';
                  const isOff = ev.k === 'o';
                  const isWoodwork = ev.k === 's' && ev.shotType === 'woodwork';
                  const rowBg = isGoal
                    ? 'bg-[#12291c] border-[#A3E635]/60'
                    : isRed
                      ? 'bg-[#31181c] border-red-500/40'
                      : isWoodwork
                        ? 'bg-[#2a1f12] border-amber-500/45'
                        : 'bg-transparent border-[#262e3d]/40';
                  return (
                    <div
                      key={`${ev.m}-${i}`}
                      className={`flex items-center gap-2.5 text-sm px-3 py-2 rounded-xl border ${rowBg}`}
                    >
                      <span className="font-display text-base text-[#a9b4c4] w-8 shrink-0 tabular-nums">
                        {ev.m}'
                      </span>
                      <span className="shrink-0">
                        {isGoal && <Activity size={14} className="text-[#A3E635]" />}
                        {isYellow && (
                          <span className="inline-block w-2.5 h-3.5 rounded-[2px] bg-amber-400" />
                        )}
                        {isRed && (
                          <span className="inline-block w-2.5 h-3.5 rounded-[2px] bg-red-500" />
                        )}
                        {isInj && <AlertTriangle size={14} className="text-red-400" />}
                        {isSub && <ArrowLeftRight size={14} className="text-emerald-400" />}
                        {isOff && <Flag size={13} className="text-[#7b8799]" />}
                        {ev.k === 'i2' && <ShieldAlert size={14} className="text-amber-300" />}
                      </span>
                      <span
                        className={`flex-1 min-w-0 ${
                          isGoal ? 'font-semibold text-[#f4f7f5]' : 'text-[#d5dde8]'
                        }`}
                      >
                        {ev.txt}
                      </span>
                      <span className="text-xs text-[#7b8799] shrink-0">
                        {ev.t === home ? homeAbbr : awayAbbr}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: Bench Controls */}
        {!ended && (
          <div className="lg:col-span-5 space-y-5">
            <div className="bg-[#131822] border border-white/10 rounded-lg p-5 space-y-3">
              <h3 className="font-display text-xl text-[#f4f7f5]">Polecenia z ławki</h3>
              <div className="grid grid-cols-2 gap-2">
                {COMMANDS.map(([k, label]) => {
                  const active = match.cmd === k;
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => toggleCommand(k, label)}
                      className={`h-10 px-3 rounded-xl text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-[#A3E635] text-[#07110b]'
                          : 'bg-[#1d2432] hover:bg-[#263042] text-[#d5dde8]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-[#262e3d]">
                <div className="text-xs text-[#a9b4c4] mb-2">Szybka zmiana stylu gry</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(Object.keys(PRESETS) as PresetStyle[]).map((style) => (
                    <button
                      key={style}
                      type="button"
                      onClick={() =>
                        onUpdateState({ ...state, style, ins: [...PRESETS[style]] })
                      }
                      className={`h-8 px-2 rounded-lg text-[11px] font-medium truncate transition-colors ${
                        state.style === style
                          ? 'bg-[#A3E635] text-[#07110b]'
                          : 'bg-[#191f2a] hover:bg-[#232c3d] text-[#c7d1de]'
                      }`}
                    >
                      {style}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="bg-[#131822] border border-white/10 rounded-lg p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xl text-[#f4f7f5]">Zmiany</h3>
                <span className="text-xs text-[#a9b4c4] tabular-nums">{match.subs}/5</span>
              </div>

              <label className="block text-xs">
                <span className="text-[#a9b4c4] block mb-1">Schodzi z boiska</span>
                <select
                  value={outId ?? ''}
                  onChange={(e) => setOutId(e.target.value ? Number(e.target.value) : null)}
                  className="w-full h-10 px-3 rounded-xl bg-[#1d2432] border border-[#2f384a] text-base sm:text-xs text-[#f4f7f5]"
                >
                  <option value="">Wybierz zawodnika</option>
                  {onList.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.n} ({POS_LABEL[p.p]} {p.o}) · {Math.round(match.sta[p.id] ?? p.f)}%
                      {match.off.includes(p.id) ? ' (poza grą)' : ''}
                      {match.yel[p.id] ? ' · ŻK' : ''}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs">
                <span className="text-[#a9b4c4] block mb-1">Wchodzi z ławki</span>
                <select
                  value={inId ?? ''}
                  onChange={(e) => setInId(e.target.value ? Number(e.target.value) : null)}
                  className="w-full h-10 px-3 rounded-xl bg-[#1d2432] border border-[#2f384a] text-base sm:text-xs text-[#f4f7f5]"
                >
                  <option value="">Wybierz rezerwowego</option>
                  {bench.map((p) => (
                    <option key={p.id} value={p.id}>
                      {matchdayBenchIds.has(p.id) ? '[Ławka] ' : '[Rez.] '}
                      {p.n} ({POS_LABEL[p.p]} {p.o}) · {p.f}%
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                disabled={!canSub}
                onClick={doSub}
                className="w-full h-10 rounded-xl bg-[#A3E635] hover:bg-[#5cff9d] disabled:opacity-35 text-[#07110b] text-sm font-semibold transition-colors"
              >
                Dokonaj zmiany
              </button>
            </div>
          </div>
        )}
      </div>
      {subDrag?.moved && (() => {
        const dp = squad.find((x) => x.id === subDrag.inPlayerId);
        if (!dp) return null;
        return (
          <div
            className="fixed z-50 pointer-events-none -translate-x-1/2 -translate-y-full flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#07110b]/95 border-2 border-[#A3E635] shadow-2xl"
            style={{ left: subDrag.x, top: subDrag.y - 16 }}
          >
            <span
              className="font-display w-6 h-6 rounded-full grid place-items-center text-xs border"
              style={{
                backgroundColor: myPrimary,
                borderColor: mySecondary,
                color: '#fff',
              }}
            >
              {dp.num}
            </span>
            <span className="text-xs font-semibold text-[#f4f7f5] whitespace-nowrap">
              {shortPlayerName(dp.n)}
            </span>
            <span className="text-[11px] font-semibold text-[#A3E635] tabular-nums">
              {dp.f}%
            </span>
          </div>
        );
      })()}
    </div>
  );
}
