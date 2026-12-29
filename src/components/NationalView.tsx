import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BriefcaseMedical,
  CalendarPlus,
  Check,
  CheckCircle2,
  Compass,
  Crown,
  Flame,
  Flag,
  Globe,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Trophy,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { CLUBS, POS_LABEL } from '../game/data';
import { getEffectiveOvr } from '../game/form';
import {
  CYCLE_LABELS,
  assistantPickSquad,
  buildDivisionsSnapshot,
  clubNameSafe,
  cycleYearOf,
} from '../game/intl_cycle';
import {
  confirmIntlCallup,
  estimateSuperstarChance,
  getAllWorldPlayers,
  getEligibleNationPlayers,
  getManagerReputationStats,
  getNation,
  getNaturalizablePlayers,
  getNextIntlOpponent,
  negotiateNaturalization,
  scheduleIntlFriendly,
  startNewIntlCycle,
} from '../game/nations';
import type { NaturalizableCandidate } from '../game/nations';
import type { CareerState, IntlCycleYear, Player, SuperstarOfferTerms } from '../game/types';
import { FriendlyModal } from './FriendlyModal';
import { MedalCeremonyModal } from './MedalCeremonyModal';
import { FormArrowBadge } from './MomentumBadge';

interface NationalViewProps {
  state: CareerState;
  onChange: (next: CareerState) => void;
  onStartIntlMatch: () => void;
  mandatoryMode?: boolean;
}

const STAGE_LABEL: Record<string, string> = {
  friendly: 'Mecz towarzyski',
  nations_group: 'Liga Narodów — Grupa',
  nl_sf: 'Final Four — Półfinał',
  nl_final: 'Final Four — FINAŁ',
  qualifiers: 'Eliminacje EURO / Copa',
  wc_qual: 'Eliminacje MŚ',
  group: 'Faza grupowa',
  r16: '1/8 finału',
  qf: 'Ćwierćfinał',
  sf: 'Półfinał',
  final: 'Wielki Finał',
  done: 'Koniec sezonu kadry',
};

export function NationalView({
  state,
  onChange,
  onStartIntlMatch,
  mandatoryMode = false,
}: NationalViewProps) {
  const [subTab, setSubTab] = useState<'callups' | 'tournament'>(
    mandatoryMode ? 'callups' : 'callups'
  );
  const [filter, setFilter] = useState<'ALL' | Player['p'] | 'PASSPORT'>('ALL');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [showFriendly, setShowFriendly] = useState(false);
  const [showCeremony, setShowCeremony] = useState(Boolean(state.intl?.ceremony));
  const [negCand, setNegCand] = useState<NaturalizableCandidate | null>(null);
  const [negTerms, setNegTerms] = useState<SuperstarOfferTerms>({
    promisedRole: 'key',
    guaranteedXI: true,
    captaincyAndNo10: false,
    useManagerRep: true,
  });
  const [passportSubFilter, setPassportSubFilter] = useState<'all' | 'snubbed' | 'dual'>('all');

  const intl = state.intl;
  const def = intl ? getNation(intl.nationCode) : null;

  // Local draft of selected IDs so user can toggle freely before hitting "Zatwierdź kadrę"
  const [draftIds, setDraftIds] = useState<number[]>(() => intl?.squadIds || []);
  const draftSet = useMemo(() => new Set(draftIds), [draftIds]);

  const allEligible = useMemo(() => {
    if (!intl) return [];
    return getEligibleNationPlayers(state, intl.nationCode);
  }, [state, intl]);

  const eligibleFiltered = useMemo(() => {
    if (filter === 'ALL' || filter === 'PASSPORT') return allEligible;
    return allEligible.filter((x) => x.player.p === filter);
  }, [allEligible, filter]);

  const naturalizable = useMemo(() => {
    if (!intl) return [];
    return getNaturalizablePlayers(state, intl.nationCode);
  }, [state, intl]);

  const scoutEntries = useMemo(() => {
    if (!intl?.scoutTargets?.length) return [];
    const worldMap = new Map<number, { player: Player; clubId: string }>();
    getAllWorldPlayers(state).forEach((entry) => {
      worldMap.set(entry.player.id, entry);
    });
    const candMap = new Map<number, NaturalizableCandidate>();
    naturalizable.forEach((c) => candMap.set(c.player.id, c));
    return intl.scoutTargets
      .map((lead) => {
        const w = worldMap.get(lead.playerId);
        if (!w) return null;
        const cand: NaturalizableCandidate = candMap.get(lead.playerId) || {
          player: w.player,
          clubId: lead.clubId,
          reason: lead.snubbed ? 'snubbed' : 'dual',
          yearsInLeague: w.player.yearsAtClub ?? 1,
          snubbed: lead.snubbed,
          originCode: lead.originCode,
          isScoutLead: true,
          rootsDetail: lead.rootsDetail,
          urgencyWindowsLeft: lead.urgencyWindowsLeft,
        };
        return { lead, cand };
      })
      .filter((x): x is { lead: NonNullable<typeof intl.scoutTargets>[number]; cand: NaturalizableCandidate } => Boolean(x));
  }, [state, intl, naturalizable]);

  const filteredNaturalizable = useMemo(() => {
    if (passportSubFilter === 'snubbed') {
      return naturalizable.filter((c) => c.snubbed || c.reason === 'snubbed');
    }
    if (passportSubFilter === 'dual') {
      return naturalizable.filter((c) => c.reason === 'dual' || c.reason === 'residency');
    }
    return naturalizable;
  }, [naturalizable, passportSubFilter]);

  const repStats = useMemo(() => getManagerReputationStats(state), [state]);

  const divisions = useMemo(() => (intl ? buildDivisionsSnapshot(intl) : []), [intl]);

  if (!intl || !def) {
    return (
      <div className="bg-[#12161e] border border-[#262e3d] rounded-lg p-8 text-center text-sm text-[#a9b4c4]">
        Aktualnie nie prowadzisz żadnej reprezentacji narodowej.
      </div>
    );
  }

  const cycleYear: IntlCycleYear = intl.cycleYear || cycleYearOf(state.season);
  const callupLocked = intl.callupConfirmed === false || Boolean(intl.callupPendingBreak);
  const nextOpp = intl.stage !== 'done' ? getNextIntlOpponent(intl) : null;
  const oppDef = nextOpp ? getNation(nextOpp.code) : null;
  const isNations = intl.stage === 'nations_group' || intl.stage === 'nl_sf' || intl.stage === 'nl_final';
  const curDiv = intl.nlDivision || 'B';
  const healthyDraftCount = allEligible.filter(
    (x) => draftSet.has(x.player.id) && x.player.inj === 0
  ).length;

  const toggleDraft = (player: Player) => {
    if (player.inj > 0) {
      setMsg({ ok: false, text: `${player.n} jest kontuzjowany (${player.inj} tyg.) i nie może jechać na zgrupowanie.` });
      return;
    }
    if (draftSet.has(player.id)) {
      setDraftIds((prev) => prev.filter((id) => id !== player.id));
    } else {
      if (draftIds.length >= 26) {
        setMsg({ ok: false, text: 'Maksymalny limit kadry na zgrupowanie to 26 zawodników.' });
        return;
      }
      setDraftIds((prev) => [...prev, player.id]);
    }
    setMsg(null);
  };

  const handleAssistantPick = () => {
    const picked = assistantPickSquad(state, intl.nationCode);
    setDraftIds(picked.map((p) => p.id));
    setMsg({
      ok: true,
      text: `Asystent dobrał optymalną kadrę (${picked.length} zdrowych zawodników) na podstawie aktualnej formy ligowej.`,
    });
  };

  const handleConfirmCallup = () => {
    const chosenPlayers = allEligible
      .map((x) => x.player)
      .filter((p) => draftSet.has(p.id) && p.inj === 0);

    if (chosenPlayers.length < 23 && allEligible.filter((x) => x.player.inj === 0).length >= 23) {
      setMsg({
        ok: false,
        text: `Wybierz minimum 23 zdrowych zawodników (obecnie: ${chosenPlayers.length}). Możesz użyć „Szybki wybór asystenta”.`,
      });
      return;
    }
    if (chosenPlayers.length < 18) {
      setMsg({ ok: false, text: 'Za mało zdrowych zawodników na kadrze (minimum 18).' });
      return;
    }
    if (chosenPlayers.length > 26) {
      setMsg({ ok: false, text: 'Maksymalnie 26 zawodników na zgrupowaniu.' });
      return;
    }

    const updated = confirmIntlCallup(state, chosenPlayers);
    onChange(updated);
    setMsg({
      ok: true,
      text: `Kadra ${def.name} (${chosenPlayers.length} graczy) zatwierdzona! Sprawdź komentarze kibiców i dziennikarzy w zakładce Social.`,
    });
  };

  const openNegotiation = (cand: NaturalizableCandidate) => {
    setNegCand(cand);
    const isStar = cand.player.o >= 83;
    setNegTerms({
      promisedRole: 'key',
      guaranteedXI: isStar,
      captaincyAndNo10: cand.player.o >= 86,
      useManagerRep: true,
    });
  };

  const handleOfferPassport = () => {
    if (!negCand) return;
    const res = negotiateNaturalization(state, negCand, negTerms);
    setMsg({ ok: res.accepted, text: res.message });
    if (res.accepted) {
      setDraftIds((prev) =>
        prev.includes(negCand.player.id) ? prev : [...prev, negCand.player.id].slice(-26)
      );
    }
    onChange(res.state);
    setNegCand(null);
  };

  const handleScheduleFriendly = (oppCode: string, venue: 'home' | 'away') => {
    const next = scheduleIntlFriendly(state, oppCode, venue);
    onChange(next);
    setShowFriendly(false);
    setMsg({
      ok: true,
      text: `Umówiono sparing vs ${getNation(oppCode).flag} ${getNation(oppCode).name} (${venue === 'home' ? 'Dom' : 'Wyjazd'}).`,
    });
  };

  const dismissCenturyBanner = () => {
    const next = structuredClone(state);
    if (next.intl) next.intl.centuryTransferBanner = null;
    onChange(next);
  };

  return (
    <div className="space-y-5 fc-view-enter">
      {/* Century Transfer Celebration Banner (85+ OVR naturalization) */}
      {intl.centuryTransferBanner && (
        <section
          role="status"
          className="rounded-2xl bg-gradient-to-r from-[#1a2e16] via-[#13221a] to-[#131822] border border-[#A3E635]/70 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-xl"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-[#A3E635] text-[#07110b] grid place-items-center shrink-0">
              <Crown size={24} />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#A3E635] tracking-wider uppercase">
                Transfer Stulecia w Kadrze!
              </div>
              <h3 className="font-display text-2xl sm:text-3xl text-[#f4f7f5] leading-tight truncate">
                {intl.centuryTransferBanner.flag} {intl.centuryTransferBanner.playerName} ({intl.centuryTransferBanner.ovr} OVR)
              </h3>
              <p className="text-xs text-[#d5dde8] mt-0.5">
                Gwiazda klubu {intl.centuryTransferBanner.clubName} zmienia barwy z {intl.centuryTransferBanner.originName} — kibice i eksperci szaleją w zakładce Social!
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={dismissCenturyBanner}
            className="min-h-[44px] px-4 rounded-xl bg-[#1d2432] hover:bg-[#2a3447] text-xs font-semibold text-[#f4f7f5] whitespace-nowrap shrink-0"
          >
            Zamknij baner
          </button>
        </section>
      )}

      {/* Mandatory Call-up Lock Banner */}
      {callupLocked && (
        <div className="rounded-xl bg-gradient-to-r from-amber-500/20 via-[#1f1a10] to-[#12161e] border border-amber-400/70 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <AlertTriangle size={22} className="text-amber-300 shrink-0" />
            <div className="min-w-0">
              <div className="font-display text-xl text-amber-300 leading-tight">
                PRZERWA REPREZENTACYJNA — Obowiązkowe powołania ({intl.callupWindowLabel || intl.tournamentName})
              </div>
              <p className="text-xs text-[#d5dde8]">
                Zatwierdź kadrę 23–26 zdrowych zawodników (z użyciem aktualnej formy ligowej), aby rozegrać mecze kadry i wznowić ligę.
              </p>
            </div>
          </div>
          <span className="px-3 py-1 rounded bg-amber-400/20 border border-amber-400/50 text-amber-200 text-xs font-bold tabular-nums shrink-0">
            Wybrano: {healthyDraftCount}/26
          </span>
        </div>
      )}

      {/* Header Banner */}
      <section className="rounded-xl bg-[#131822] border border-white/10 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div
            className="w-16 h-16 rounded-xl grid place-items-center text-4xl border border-white/20 shrink-0"
            style={{ background: `linear-gradient(135deg, ${def.color1}, ${def.color2})` }}
          >
            {def.flag}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#A3E635] uppercase tracking-wider">
              {def.federation} · {def.confed} · Dywizja {curDiv} · Rep. {def.reputation}
            </div>
            <h2 className="font-display text-3xl text-[#f4f7f5] leading-tight truncate">
              Reprezentacja {def.name}
            </h2>
            <div className="text-xs text-[#a9b4c4] mt-0.5 tabular-nums flex flex-wrap gap-x-3 gap-y-0.5">
              <span>Cykl: <b className="text-[#f4f7f5]">Sezon {cycleYear}/4</b></span>
              <span>Rozgrywki: <b className="text-[#f4f7f5]">{STAGE_LABEL[intl.stage] || intl.stage}</b></span>
              <span>Zgranie: <b className="text-sky-300">{intl.chemistry ?? 68}%</b></span>
              <span>Paszporty: <b className="text-amber-300">{intl.naturalizedThisSeason}/2</b></span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {intl.ceremony && (
            <button
              type="button"
              onClick={() => setShowCeremony(true)}
              className="h-11 px-4 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#07110b] font-display text-lg tracking-wide flex items-center gap-1.5"
            >
              <Award size={17} />
              Gala medali
            </button>
          )}
          {intl.stage === 'done' ? (
            <button
              type="button"
              onClick={() => {
                const next = startNewIntlCycle(state);
                onChange(next);
                setDraftIds(next.intl?.squadIds || []);
              }}
              className="h-11 px-5 rounded-lg bg-[#A3E635] hover:bg-[#5cff9d] text-[#07110b] font-display text-lg tracking-wide flex items-center gap-2"
            >
              <RotateCcw size={17} />
              Sezon {((cycleYear % 4) + 1)}/4 cyklu
            </button>
          ) : (
            <button
              type="button"
              disabled={callupLocked}
              onClick={onStartIntlMatch}
              title={callupLocked ? 'Najpierw zatwierdź powołania 23–26 zawodników' : ''}
              className="h-11 px-5 rounded-lg bg-[#A3E635] hover:bg-[#5cff9d] disabled:opacity-40 text-[#07110b] font-display text-lg tracking-wide flex items-center gap-2"
            >
              <Play size={16} fill="currentColor" />
              Zagraj {oppDef ? `vs ${oppDef.flag} ${oppDef.name}` : 'mecz'}
            </button>
          )}
        </div>
      </section>

      {/* 4-Year International Cycle Progress Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {([1, 2, 3, 4] as IntlCycleYear[]).map((yr) => {
          const active = yr === cycleYear;
          const done = yr < cycleYear;
          return (
            <div
              key={yr}
              className={`rounded-lg p-3 border text-left transition-colors ${
                active
                  ? 'bg-[#12261c] border-[#A3E635]'
                  : done
                    ? 'bg-[#12161e] border-[#2f3d35] opacity-85'
                    : 'bg-[#0d1118] border-[#262e3d] opacity-75'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`text-xs font-bold ${active ? 'text-[#A3E635]' : 'text-[#f4f7f5]'}`}>
                  {CYCLE_LABELS[yr].title}
                </span>
                {done && <CheckCircle2 size={14} className="text-[#A3E635] shrink-0" />}
              </div>
              <p className="text-[11px] text-[#a9b4c4] mt-1 leading-snug">
                {CYCLE_LABELS[yr].desc}
              </p>
            </div>
          );
        })}
      </section>

      {msg && (
        <div
          role="status"
          className={`rounded-lg px-4 py-3 text-sm border flex items-center justify-between gap-2 ${
            msg.ok
              ? 'bg-[#12291c] border-[#A3E635]/50 text-[#7affad]'
              : 'bg-[#2b1518] border-red-500/40 text-red-200'
          }`}
        >
          <span>{msg.text}</span>
          <button type="button" onClick={() => setMsg(null)} className="text-xs opacity-75 hover:opacity-100">
            OK
          </button>
        </div>
      )}

      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#131822] border border-white/10 rounded-xl w-fit">
          {(
            [
              ['callups', 'Powołania na zgrupowanie (23–26)', Users],
              ['tournament', 'Terminarz / Turnieje', Trophy],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSubTab(key)}
              className={`h-9 px-3.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                subTab === key
                  ? 'bg-[#A3E635] text-[#07110b]'
                  : 'text-[#a9b4c4] hover:text-white'
              }`}
            >
              <Icon size={14} />
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowFriendly(true)}
          className="h-9 px-3.5 rounded-lg bg-[#1d2432] hover:bg-[#2a3447] border border-[#A3E635]/40 text-xs font-semibold text-[#A3E635] flex items-center gap-1.5 whitespace-nowrap"
        >
          <CalendarPlus size={14} />
          Umów mecz towarzyski
        </button>
      </div>

      {/* Sub-tab 1: Mandatory Call-Ups + Passport Filter */}
      {subTab === 'callups' && (
        <section className="space-y-3.5">
          {/* Action Toolbar */}
          <div className="rounded-xl bg-[#131822] border border-white/10 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[#a9b4c4]">
              Wybrano: <b className={`tabular-nums text-sm ${healthyDraftCount >= 23 && healthyDraftCount <= 26 ? 'text-[#A3E635]' : 'text-amber-300'}`}>{healthyDraftCount}</b> / 23–26 zdrowych zawodników.
              {callupLocked ? ' Zatwierdź listę, aby odblokować mecz.' : ' Możesz dowolnie korygować skład.'}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleAssistantPick}
                className="h-9 px-3.5 rounded-lg bg-[#1d2432] hover:bg-[#2a3447] border border-[#3a465c] text-xs font-semibold text-[#f4f7f5] flex items-center gap-1.5"
              >
                <Sparkles size={14} className="text-[#A3E635]" />
                Szybki wybór asystenta
              </button>
              <button
                type="button"
                onClick={handleConfirmCallup}
                className="h-9 px-4 rounded-lg bg-[#A3E635] hover:bg-[#5cff9d] text-[#07110b] text-xs font-bold flex items-center gap-1.5"
              >
                <CheckCircle2 size={14} />
                Zatwierdź kadrę ({healthyDraftCount})
              </button>
            </div>
          </div>

          {/* Position & Passport Filters */}
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#131822] border border-white/10 rounded-lg w-fit">
            {(['ALL', 'B', 'O', 'P', 'N'] as const).map((pos) => (
              <button
                key={pos}
                type="button"
                onClick={() => setFilter(pos)}
                className={`px-2.5 py-1.5 rounded text-xs font-semibold transition-colors ${
                  filter === pos
                    ? 'bg-[#A3E635] text-[#07110b]'
                    : 'text-[#a9b4c4] hover:text-white'
                }`}
              >
                {pos === 'ALL' ? 'Wszyscy' : POS_LABEL[pos]}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setFilter('PASSPORT')}
              className={`px-3 py-1.5 rounded text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                filter === 'PASSPORT'
                  ? 'bg-amber-400 text-[#07110b]'
                  : 'text-amber-300 hover:bg-amber-400/10'
              }`}
            >
              <Flag size={12} />
              Kwalifikują się do paszportu ({naturalizable.length})
            </button>
          </div>

          {/* Passport Eligibility, Snubbed Stars & Scout Report View */}
          {filter === 'PASSPORT' ? (
            <div className="space-y-4">
              {/* Scout Report: Wielkie Nazwiska do Przejęcia */}
              <div className="rounded-xl bg-[#131822] border border-white/10 p-4 sm:p-5 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="font-display text-xl text-[#f4f7f5] flex items-center gap-2">
                      <Compass size={18} className="text-[#A3E635]" />
                      Raport Skauta: Wielkie Nazwiska do Przejęcia
                    </div>
                    <p className="text-xs text-[#a9b4c4]">
                      Gwiazdy z topowych lig (82–89 OVR) rozważające zmianę barw narodowych w tym oknie — wyprzedź ich macierzystą federację.
                    </p>
                  </div>
                  <div className="text-xs text-[#a9b4c4] tabular-nums">
                    Limit paszportów: <b className="text-amber-300">{intl.naturalizedThisSeason}/2</b> · Reputacja:{' '}
                    <b className="text-[#A3E635]">{repStats.repScore}/100</b>
                  </div>
                </div>

                {scoutEntries.length === 0 ? (
                  <p className="text-xs text-[#8793a6]">
                    Skaut przygotowuje nową listę celów na kolejne okno reprezentacyjne.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {scoutEntries.map(({ lead, cand }) => {
                      const p = cand.player;
                      const originDef = getNation(lead.originCode);
                      const limitReached = intl.naturalizedThisSeason >= 2;
                      const isDone = Boolean(lead.claimed);
                      const isLost = Boolean(lead.lostToOrigin);
                      return (
                        <div
                          key={p.id}
                          className={`rounded-xl p-4 border flex items-center justify-between gap-3 ${
                            isDone
                              ? 'bg-[#102419] border-[#A3E635]/50'
                              : isLost
                                ? 'bg-[#1a1316] border-red-500/30 opacity-70'
                                : 'bg-[#0d1118] border-[#262e3d]'
                          }`}
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-display text-xl leading-none px-2 py-1 rounded bg-[#1d2432] text-[#A3E635] tabular-nums shrink-0">
                                {p.o}
                              </span>
                              <span className="font-semibold text-sm text-[#f4f7f5] truncate">
                                {p.n}
                              </span>
                              <FormArrowBadge p={p} compact />
                            </div>
                            <div className="text-xs text-[#a9b4c4] tabular-nums truncate">
                              {POS_LABEL[p.p]} · {p.a} l. · {clubNameSafe(cand.clubId)} · {originDef.flag} {originDef.name}
                            </div>
                            <div className="text-[11px] text-amber-200/90 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              <span>{lead.rootsDetail}</span>
                              {!isDone && !isLost && (
                                <span className="text-[#8793a6] tabular-nums">
                                  · Wyścig: {lead.urgencyWindowsLeft} {lead.urgencyWindowsLeft === 1 ? 'okno' : 'okna'}
                                </span>
                              )}
                            </div>
                          </div>

                          {isDone ? (
                            <span className="text-xs font-bold text-[#A3E635] whitespace-nowrap shrink-0">
                              Pozyskany ✓
                            </span>
                          ) : isLost ? (
                            <span className="text-xs font-semibold text-red-300 whitespace-nowrap shrink-0">
                              Zablokowany
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={limitReached}
                              onClick={() => openNegotiation(cand)}
                              className="min-h-[44px] px-3.5 rounded-xl bg-[#A3E635] hover:bg-[#5cff9d] disabled:opacity-35 text-[#07110b] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                            >
                              <Crown size={14} />
                              Projekt Supergwiazdy
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Sub-filter & All Eligible Candidates */}
              <div className="rounded-lg bg-[#131822] border border-white/10 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="space-y-0.5">
                  <div className="font-semibold text-[#f4f7f5] flex items-center gap-1.5">
                    <Globe size={14} className="text-amber-300" />
                    Baza zawodników do naturalizacji ({def.name})
                  </div>
                  <p className="text-[#a9b4c4]">
                    Pominięte gwiazdy potęg (82–90 OVR), piłkarze z podwójnym obywatelstwem oraz rezydenci ligi (min. 3 sezony).
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1 p-1 bg-[#0d1118] border border-white/10 rounded-lg">
                  {(
                    [
                      ['all', `Wszyscy (${naturalizable.length})`],
                      ['snubbed', 'Pominięte gwiazdy'],
                      ['dual', 'Korzenie i rezydencja'],
                    ] as const
                  ).map(([fk, flabel]) => (
                    <button
                      key={fk}
                      type="button"
                      onClick={() => setPassportSubFilter(fk)}
                      className={`min-h-[36px] px-3 rounded text-xs font-semibold transition-colors whitespace-nowrap ${
                        passportSubFilter === fk
                          ? 'bg-[#A3E635] text-[#07110b]'
                          : 'text-[#a9b4c4] hover:text-white'
                      }`}
                    >
                      {flabel}
                    </button>
                  ))}
                </div>
              </div>

              {filteredNaturalizable.length === 0 ? (
                <div className="bg-[#131822] border border-white/10 rounded-lg p-8 text-center text-sm text-[#a9b4c4]">
                  Aktualnie brak zawodników w tej kategorii dla {def.name}.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredNaturalizable.map((cand) => {
                    const p = cand.player;
                    const limitReached = intl.naturalizedThisSeason >= 2;
                    const isStar = p.o >= 83;
                    const statusText = cand.snubbed
                      ? `Sfrustrowany brakiem powołań (${cand.originCode ? getNation(cand.originCode).name : p.nat || 'potęga'})`
                      : cand.reason === 'dual'
                        ? cand.rootsDetail || 'Podwójne obywatelstwo / korzenie'
                        : `${cand.yearsInLeague} sez. w lidze kraju`;

                    return (
                      <div
                        key={p.id}
                        className="rounded-xl bg-[#131822] border border-white/10 p-4 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-display text-lg leading-none px-1.5 py-0.5 rounded bg-[#1d2432] text-[#f4f7f5] tabular-nums shrink-0">
                              {p.o}
                            </span>
                            <span className="font-semibold text-sm text-[#f4f7f5] truncate">
                              {p.n}
                            </span>
                            <FormArrowBadge p={p} compact />
                          </div>
                          <div className="text-xs text-[#a9b4c4] tabular-nums truncate">
                            {POS_LABEL[p.p]} · {p.a} l. · {p.nat || 'Zagranica'} · {clubNameSafe(cand.clubId)}
                          </div>
                          <div className="text-[11px] flex items-center gap-1.5 text-amber-200/90">
                            {cand.snubbed && <Flame size={12} className="text-amber-300 shrink-0" />}
                            <span className="truncate">{statusText}</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={limitReached}
                          onClick={() => openNegotiation(cand)}
                          className="min-h-[44px] px-3.5 rounded-xl bg-[#A3E635] hover:bg-[#5cff9d] disabled:opacity-35 text-[#07110b] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                        >
                          <UserPlus size={14} />
                          {isStar ? 'Projekt Supergwiazdy' : 'Zaoferuj paszport'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            /* Eligible Players Grid with Form Arrows & Injury Block */
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {eligibleFiltered.map(({ player, clubId }) => {
                const injured = player.inj > 0;
                const called = draftSet.has(player.id) && !injured;
                const eff = getEffectiveOvr(player);
                return (
                  <div
                    key={player.id}
                    className={`rounded-xl px-3.5 py-2.5 border flex items-center justify-between gap-2.5 ${
                      injured
                        ? 'bg-[#1a1316] border-red-500/35 opacity-75'
                        : called
                          ? 'bg-[#12241a] border-[#A3E635]/60'
                          : 'bg-[#12161e] border-[#262e3d]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-11 h-10 rounded-lg bg-[#1d2432] flex flex-col items-center justify-center shrink-0 tabular-nums">
                        <span className="font-display text-lg leading-none text-[#f4f7f5]">
                          {eff}
                        </span>
                        <FormArrowBadge p={player} compact />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#f4f7f5] truncate flex items-center gap-1.5">
                          <span className="truncate">{player.n}</span>
                          {intl.naturalizedIds.includes(player.id) && (
                            <span title="Naturalizowany" className="text-[10px] text-amber-300 shrink-0">
                              <Flag size={10} />
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#a9b4c4] truncate tabular-nums">
                          {POS_LABEL[player.p]} · {player.a} l. · baz. {player.o} · {clubNameSafe(clubId)}
                        </div>
                        {injured && (
                          <div className="text-[10px] text-red-400 font-semibold flex items-center gap-1 mt-0.5">
                            <BriefcaseMedical size={11} />
                            Kontuzja ({player.inj} tyg.) — niedostępny
                          </div>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={injured}
                      onClick={() => toggleDraft(player)}
                      className={`h-8 px-2.5 rounded-lg text-[11px] font-bold shrink-0 flex items-center gap-1 transition-colors ${
                        injured
                          ? 'bg-red-500/20 text-red-300 cursor-not-allowed'
                          : called
                            ? 'bg-[#A3E635] text-[#07110b] hover:bg-[#5cff9d]'
                            : 'bg-[#1d2432] text-[#f4f7f5] hover:bg-[#2a3447]'
                      }`}
                    >
                      {injured ? (
                        'Kont.'
                      ) : called ? (
                        <>
                          <Check size={12} /> W kadrze
                        </>
                      ) : (
                        'Powołaj'
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Sub-tab 2: Full Tournament, Nations League A-D, 4-Pot Draw & Bracket */}
      {subTab === 'tournament' && (
        <div className="space-y-5">
          {intl.scheduledFriendly && (
            <div className="rounded-xl bg-[#102419] border border-[#A3E635]/60 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="text-sm text-[#f4f7f5]">
                Zaplanowany sparing:{' '}
                <b>
                  {def.flag} {def.name} vs {getNation(intl.scheduledFriendly.oppCode).flag}{' '}
                  {getNation(intl.scheduledFriendly.oppCode).name}
                </b>{' '}
                ({intl.scheduledFriendly.venue === 'home' ? 'Dom +2 OVR' : 'Wyjazd'})
              </div>
              <button
                type="button"
                disabled={callupLocked}
                onClick={onStartIntlMatch}
                className="h-9 px-4 rounded-lg bg-[#A3E635] hover:bg-[#5cff9d] disabled:opacity-40 text-[#07110b] text-xs font-bold flex items-center gap-1.5"
              >
                <Play size={13} fill="currentColor" />
                Rozegraj sparing
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Group Table (Nations League / EURO / Mundial) */}
            <section className="lg:col-span-7 bg-[#131822] border border-white/10 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-2xl text-[#f4f7f5]">
                  {intl.tournamentName} — Grupa
                </h3>
                <span className="text-xs text-[#a9b4c4] tabular-nums">
                  Kolejka {Math.min(3, intl.groupRound)}/3
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-xs text-[#8793a6] border-b border-[#262e3d]">
                      <th className="py-2 text-left font-medium">#</th>
                      <th className="py-2 text-left font-medium">Reprezentacja</th>
                      <th className="py-2 text-center font-medium">M</th>
                      <th className="py-2 text-center font-medium">W-R-P</th>
                      <th className="py-2 text-center font-medium">Bramki</th>
                      <th className="py-2 text-right font-medium">Pkt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#262e3d]">
                    {intl.groupTable.map((row, idx) => {
                      const rDef = getNation(row.code);
                      const isMe = row.code === def.code;
                      const promo = isNations ? idx === 0 : idx < 2;
                      const rel = isNations && idx === 3 && curDiv !== 'D';
                      return (
                        <tr
                          key={row.code}
                          className={isMe ? 'bg-[#17261f] text-[#f4f7f5] font-semibold' : 'text-[#d5dde8]'}
                        >
                          <td className="py-2.5 pr-2 tabular-nums">
                            <span className={promo ? 'text-[#A3E635]' : rel ? 'text-red-400' : 'text-[#8793a6]'}>
                              {idx + 1}.
                            </span>
                          </td>
                          <td className="py-2.5">
                            <span className="mr-1.5">{rDef.flag}</span>
                            {rDef.name}
                          </td>
                          <td className="py-2.5 text-center tabular-nums">{row.p}</td>
                          <td className="py-2.5 text-center tabular-nums text-xs">
                            {row.w}-{row.d}-{row.l}
                          </td>
                          <td className="py-2.5 text-center tabular-nums text-xs">
                            {row.gf}:{row.ga}
                          </td>
                          <td className="py-2.5 text-right font-display text-lg tabular-nums">
                            {row.pts}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="text-[11px] text-[#8793a6]">
                {isNations
                  ? curDiv === 'A'
                    ? '1. miejsce: awans do Final Four Ligi Narodów. 4. miejsce: spadek do Dywizji B.'
                    : `1. miejsce: awans do wyższej dywizji. 4. miejsce: spadek (jeśli poniżej A/B/C).`
                  : 'Awans do fazy pucharowej (1/8 finału) uzyskują dwie najlepsze drużyny w grupie.'}
              </p>

              {/* 4-Pot Draw preview for Year 2 & 4 */}
              {intl.pots && intl.pots.length === 4 && (cycleYear === 2 || cycleYear === 4) && (
                <div className="pt-3 border-t border-[#262e3d] space-y-2.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#a9b4c4]">
                    Losowanie z 4 koszyków
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {intl.pots.map((pot, idx) => (
                      <div key={idx} className="rounded-lg bg-[#0d1118] border border-[#262e3d] p-2.5">
                        <div className="text-[10px] font-bold text-[#A3E635] mb-1.5">
                          Koszyk {idx + 1}
                        </div>
                        <div className="flex flex-wrap gap-1 text-xs">
                          {pot.slice(0, 6).map((code) => (
                            <span
                              key={code}
                              title={getNation(code).name}
                              className={code === def.code ? 'ring-1 ring-[#A3E635] rounded px-0.5' : ''}
                            >
                              {getNation(code).flag}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Right: Interactive Knockout Bracket + Trophies */}
            <section className="lg:col-span-5 space-y-4">
              <div className="bg-[#131822] border border-white/10 rounded-xl p-5 space-y-3">
                <h3 className="font-display text-xl text-[#f4f7f5] flex items-center gap-2">
                  <Shield size={17} className="text-[#A3E635]" />
                  {isNations ? 'Final Four Ligi Narodów' : 'Drabinka pucharowa (1/8 → Finał)'}
                </h3>
                <div className="space-y-2 text-xs">
                  {(isNations
                    ? ([
                        ['nl_sf', 'Półfinał Final Four', intl.knockoutOpponents.sf],
                        ['nl_final', 'FINAŁ Ligi Narodów', intl.knockoutOpponents.final],
                      ] as const)
                    : ([
                        ['r16', '1/8 finału', intl.knockoutOpponents.r16],
                        ['qf', 'Ćwierćfinał', intl.knockoutOpponents.qf],
                        ['sf', 'Półfinał', intl.knockoutOpponents.sf],
                        ['final', 'WIELKI FINAŁ', intl.knockoutOpponents.final],
                      ] as const)
                  ).map(([stageKey, label, oppCode]) => {
                    const o = getNation(oppCode || 'FR');
                    const active = intl.stage === stageKey;
                    const hist = (intl.bracketHistory || []).find((x) => x.stage === stageKey);
                    return (
                      <div
                        key={stageKey}
                        className={`rounded-lg px-3 py-2.5 border flex items-center justify-between gap-2 ${
                          active
                            ? 'bg-[#17261f] border-[#A3E635] text-[#f4f7f5] font-semibold'
                            : hist?.played
                              ? hist.won
                                ? 'bg-[#102419] border-[#A3E635]/40 text-[#c7f9db]'
                                : 'bg-[#261417] border-red-500/40 text-red-200'
                              : 'bg-[#0d1118] border-[#262e3d] text-[#a9b4c4]'
                        }`}
                      >
                        <span>{label}</span>
                        <span className="tabular-nums">
                          {o.flag} {o.name}
                          {hist?.score ? ` (${hist.score})` : ''}
                        </span>
                      </div>
                    );
                  })}
                </div>
                {intl.lastSummary && (
                  <p className="text-xs text-[#c7d1de] pt-2 border-t border-[#262e3d] leading-relaxed">
                    {intl.lastSummary}
                  </p>
                )}
              </div>

              <div className="bg-[#131822] border border-white/10 rounded-xl p-5 space-y-2">
                <h3 className="font-display text-xl text-[#f4f7f5] flex items-center gap-2">
                  <Trophy size={17} className="text-amber-300" />
                  Trofea reprezentacji ({intl.trophies.length})
                </h3>
                {intl.trophies.length === 0 ? (
                  <p className="text-xs text-[#8793a6]">
                    Brak zdobytych pucharów — walcz o Ligę Narodów, EURO i Mundial!
                  </p>
                ) : (
                  <ul className="space-y-1.5 text-xs text-amber-200">
                    {intl.trophies.map((t, i) => (
                      <li key={i} className="flex items-center gap-2">
                        <Trophy size={13} className="text-amber-300 shrink-0" />
                        <span>{t}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          </div>

          {/* Nations League Divisions Overview (A-D) */}
          <section className="bg-[#131822] border border-white/10 rounded-xl p-5 space-y-3">
            <h3 className="font-display text-xl text-[#f4f7f5]">
              Dywizje Ligi Narodów (awanse i spadki)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {divisions.map(({ div, codes }) => (
                <div
                  key={div}
                  className={`rounded-lg p-3 border ${
                    curDiv === div ? 'bg-[#17261f] border-[#A3E635]/60' : 'bg-[#0d1118] border-[#262e3d]'
                  }`}
                >
                  <div className="text-xs font-bold text-[#A3E635] mb-2">
                    Dywizja {div} {curDiv === div ? '· Twoja' : ''}
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-xs text-[#d5dde8]">
                    {codes.map((c) => {
                      const nd = getNation(c);
                      return (
                        <span
                          key={c}
                          className={`px-1.5 py-0.5 rounded bg-[#12161e] border text-[11px] ${
                            c === def.code
                              ? 'border-[#A3E635] text-[#A3E635] font-bold'
                              : 'border-[#262e3d]'
                          }`}
                        >
                          {nd.flag} {nd.code}
                        </span>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Projekt Supergwiazdy / Naturalization Negotiation Bottom Sheet */}
      {negCand && (() => {
        const chancePct = estimateSuperstarChance(state, negCand, negTerms);
        const isSuperstar = negCand.player.o >= 83;
        return (
          <div
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
            role="dialog"
            aria-modal="true"
          >
            <div className="w-full max-w-lg rounded-t-2xl sm:rounded-2xl bg-[#131822] border border-white/10 p-5 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
              <div className="w-10 h-1 rounded-full bg-white/20 mx-auto sm:hidden" />

              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs text-[#A3E635] font-bold uppercase tracking-wider">
                    {isSuperstar ? 'Projekt Supergwiazdy' : 'Negocjacje paszportowe'}
                  </div>
                  <h3 className="font-display text-2xl sm:text-3xl text-[#f4f7f5] leading-tight">
                    {negCand.player.n} ({negCand.player.o} OVR)
                  </h3>
                  <p className="text-xs text-[#a9b4c4] mt-0.5">
                    {clubNameSafe(negCand.clubId)} · {negCand.player.nat || 'Zagranica'} → {def.flag} {def.name}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Zamknij"
                  onClick={() => setNegCand(null)}
                  className="min-w-[44px] min-h-[44px] rounded-xl bg-[#1d2432] hover:bg-[#2a3447] grid place-items-center text-[#d5dde8]"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Chance Meter */}
              <div className="rounded-xl bg-[#0d1118] border border-white/10 p-3.5 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#a9b4c4]">Szansa przekonania zawodnika</span>
                  <b
                    className={`font-display text-2xl leading-none tabular-nums ${
                      chancePct >= 80 ? 'text-[#A3E635]' : chancePct >= 55 ? 'text-amber-300' : 'text-red-300'
                    }`}
                  >
                    {chancePct}%
                  </b>
                </div>
                <div className="h-2 rounded-full bg-[#1d2432] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-200 ${
                      chancePct >= 80 ? 'bg-[#A3E635]' : chancePct >= 55 ? 'bg-amber-400' : 'bg-red-400'
                    }`}
                    style={{ width: `${chancePct}%` }}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#8793a6] pt-1">
                  <span>
                    Status:{' '}
                    <b className="text-[#f4f7f5]">
                      {negCand.snubbed
                        ? 'Sfrustrowany brakiem powołań (+22%)'
                        : negCand.reason === 'dual'
                          ? 'Korzenie / Podwójny paszport (+12%)'
                          : `${negCand.yearsInLeague} sez. rezydencji`}
                    </b>
                  </span>
                  <span className="tabular-nums">
                    Limit sezonu: <b className="text-amber-300">{intl.naturalizedThisSeason}/2</b>
                  </span>
                </div>
              </div>

              {/* Superstar Offer Package Toggles */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#d5dde8]">
                  Pakiet przekonywania {isSuperstar ? 'Supergwiazdy' : 'zawodnika'}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setNegTerms((t) => ({ ...t, guaranteedXI: !t.guaranteedXI }))
                  }
                  className={`w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors ${
                    negTerms.guaranteedXI
                      ? 'bg-[#12261c] border-[#A3E635]'
                      : 'bg-[#0d1118] border-[#262e3d]'
                  }`}
                >
                  <div>
                    <div className="text-xs font-semibold text-[#f4f7f5]">
                      Gwarancja gry w wyjściowej jedenastce
                    </div>
                    <div className="text-[11px] text-[#8793a6]">
                      Miejsce w podstawowym składzie kadry na najbliższe mecze
                    </div>
                  </div>
                  <span className="text-xs font-bold text-[#A3E635] tabular-nums shrink-0">
                    {negTerms.guaranteedXI ? 'Włączone (+18%)' : '+18%'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setNegTerms((t) => ({ ...t, captaincyAndNo10: !t.captaincyAndNo10 }))
                  }
                  className={`w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors ${
                    negTerms.captaincyAndNo10
                      ? 'bg-[#12261c] border-[#A3E635]'
                      : 'bg-[#0d1118] border-[#262e3d]'
                  }`}
                >
                  <div>
                    <div className="text-xs font-semibold text-[#f4f7f5]">
                      Opaska kapitana reprezentacji i numer 10
                    </div>
                    <div className="text-[11px] text-[#8793a6]">
                      Lider drużyny na boisku i prestiżowa koszulka z #10
                    </div>
                  </div>
                  <span className="text-xs font-bold text-[#A3E635] tabular-nums shrink-0">
                    {negTerms.captaincyAndNo10 ? 'Włączone (+16%)' : '+16%'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setNegTerms((t) => ({ ...t, useManagerRep: !t.useManagerRep }))
                  }
                  className={`w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors ${
                    negTerms.useManagerRep
                      ? 'bg-[#12261c] border-[#A3E635]'
                      : 'bg-[#0d1118] border-[#262e3d]'
                  }`}
                >
                  <div>
                    <div className="text-xs font-semibold text-[#f4f7f5]">
                      Reputacja Selekcjonera ({repStats.repLabel})
                    </div>
                    <div className="text-[11px] text-[#8793a6] tabular-nums">
                      Ocena {repStats.repScore}/100 · {repStats.winsCount} wygranych · {repStats.trophiesCount} pucharów
                    </div>
                  </div>
                  <span className="text-xs font-bold text-[#A3E635] tabular-nums shrink-0">
                    {negTerms.useManagerRep ? `Użyta (+${repStats.chanceBonusPct}%)` : `+${repStats.chanceBonusPct}%`}
                  </span>
                </button>

                <label className="block text-xs space-y-1 pt-1">
                  <span className="text-[#a9b4c4]">Rola w projekcie kadry</span>
                  <select
                    value={negTerms.promisedRole}
                    onChange={(e) =>
                      setNegTerms((t) => ({
                        ...t,
                        promisedRole: e.target.value as 'key' | 'rotation',
                      }))
                    }
                    className="w-full h-11 px-3 rounded-xl bg-[#1d2432] border border-[#2f384a] text-base sm:text-sm text-[#f4f7f5]"
                  >
                    <option value="key">Kluczowa postać i twarz reprezentacji (+8%)</option>
                    <option value="rotation">Zawodnik rotacyjny</option>
                  </select>
                </label>
              </div>

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setNegCand(null)}
                  className="flex-1 min-h-[44px] rounded-xl bg-[#1d2432] hover:bg-[#2a3447] text-xs font-semibold text-[#d5dde8]"
                >
                  Anuluj
                </button>
                <button
                  type="button"
                  onClick={handleOfferPassport}
                  className="flex-1 min-h-[44px] rounded-xl bg-[#A3E635] hover:bg-[#5cff9d] text-[#07110b] text-xs font-bold whitespace-nowrap px-3"
                >
                  {isSuperstar ? 'Przedstaw Projekt Supergwiazdy' : 'Złóż ofertę paszportu'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {showFriendly && (
        <FriendlyModal
          nationCode={def.code}
          onSchedule={handleScheduleFriendly}
          onClose={() => setShowFriendly(false)}
        />
      )}

      {showCeremony && intl.ceremony && (
        <MedalCeremonyModal
          ceremony={intl.ceremony}
          onClose={() => {
            setShowCeremony(false);
            const next = structuredClone(state);
            if (next.intl) next.intl.ceremony = null;
            onChange(next);
          }}
        />
      )}
    </div>
  );
}
