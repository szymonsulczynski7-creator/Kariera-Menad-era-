import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Layers,
  Menu,
  PieChart,
  Trophy,
  Users,
} from 'lucide-react';
import { CLUBS } from './game/data';
import { createDeadlineDay, isDeadlineDayRound } from './game/deadline';
import {
  advanceSeason,
  createNewGame,
  finishRound,
  isWindowOpen,
  startMatch,
  upgradeState,
} from './game/engine';
import {
  advanceIntlAfterMatch,
  createIntlMatch,
  createNationalCareer,
  getNation,
  initIntlState,
  startNewIntlCycle,
} from './game/nations';
import { finalizeSellTransfer } from './game/transfers';
import { resolvePressConference, selectSponsorOffer } from './game/office_features';
import type {
  CareerState,
  ClubKits,
  MatchEvent,
  MatchState,
  Player,
  SavedLineupSnapshot,
  SellDemand,
} from './game/types';
import { ClubBadge } from './components/ClubBadge';
import { ClubSelect } from './components/ClubSelect';
import { FinancesView } from './components/FinancesView';
import { ReservesView } from './components/ReservesView';
import { SquadSuperTable } from './components/SquadSuperTable';
import { getWindowCountdown } from './game/skHelpers';
import { OfficeView } from './components/OfficeView';
import { MarketView } from './components/MarketView';
import { AcademyView } from './components/AcademyView';
import { TableView } from './components/TableView';
import { SocialView } from './components/SocialView';
import { NationalView } from './components/NationalView';
import { MatchView } from './components/MatchView';
import { PreMatchLineupModal } from './components/PreMatchLineupModal';
import type { PreMatchConfirmPayload } from './components/PreMatchLineupModal';
import { KitEditorModal } from './components/KitEditorModal';
import { DeadlineDayModal } from './components/DeadlineDayModal';
import { ConfettiOverlay } from './components/ConfettiOverlay';
import { SponsorSheet } from './components/SponsorSheet';
import { FacilitiesSheet } from './components/FacilitiesSheet';
import { PressConferenceSheet } from './components/PressConferenceSheet';
import { DataPacksSheet } from './components/DataPacksSheet';
import { TitleScreenManager } from './components/TitleScreenManager';
import {
  getActiveSlotId,
  setActiveSlotId as persistActiveSlotId,
  loadCareerState,
  saveCareerState,
} from './game/saveManager';

function captureLineupSnapshot(s: CareerState): SavedLineupSnapshot {
  return {
    xi: [...s.xi],
    bench: s.bench ? [...s.bench] : undefined,
    form: s.form,
    style: s.style,
    ins: [s.ins[0], s.ins[1], s.ins[2], s.ins[3]],
    tacticMode: s.tacticMode,
    customCoords: s.customCoords ? structuredClone(s.customCoords) : undefined,
    roles: { ...(s.roles || {}) },
  };
}

function restoreLineupSnapshot(s: CareerState, snap: SavedLineupSnapshot): CareerState {
  const squadIds = new Set((s.squads[s.club] || []).map((p) => p.id));
  const restoredXI = snap.xi.map((id) => (id !== null && squadIds.has(id) ? id : null));
  const restoredBench = snap.bench
    ? snap.bench.filter((id) => squadIds.has(id))
    : undefined;

  return {
    ...s,
    xi: restoredXI,
    bench: restoredBench ?? s.bench,
    form: snap.form,
    style: snap.style,
    ins: [snap.ins[0], snap.ins[1], snap.ins[2], snap.ins[3]],
    tacticMode: snap.tacticMode,
    customCoords: snap.customCoords ? structuredClone(snap.customCoords) : s.customCoords,
    roles: { ...(snap.roles || {}) },
    preMatchBackup: null,
  };
}

export default function App() {
  const [activeSlotId, setActiveSlotId] = useState<string>(() => {
    return getActiveSlotId();
  });

  const [state, setState] = useState<CareerState | null>(() => {
    const slotId = getActiveSlotId();
    const loaded = loadCareerState(slotId);
    if (loaded?.preMatchBackup) {
      return restoreLineupSnapshot(loaded, loaded.preMatchBackup);
    }
    return loaded;
  });
  const [tab, setTab] = useState(1);
  const [match, setMatch] = useState<MatchState | null>(null);
  const [pendingMatch, setPendingMatch] = useState<
    | { kind: 'club'; fixture: [string, string] }
    | { kind: 'intl' }
    | null
  >(null);
  const [err, setErr] = useState('');
  const [showKits, setShowKits] = useState(false);
  const [showDeadline, setShowDeadline] = useState(false);
  const [showSponsor, setShowSponsor] = useState(false);
  const [showFacilities, setShowFacilities] = useState(false);
  const [showPress, setShowPress] = useState(false);
  const [showDataPacks, setShowDataPacks] = useState(false);
  const [clubTrophiesCelebration, setClubTrophiesCelebration] = useState<string[] | null>(null);

  useEffect(() => {
    try {
      if (state) {
        persistActiveSlotId(activeSlotId);
        saveCareerState(activeSlotId, state);
      }
    } catch {
      setErr('Nie można zapisać postępu gry w tej przeglądarce.');
    }
  }, [state, activeSlotId]);

  const handleQuitToMenu = () => {
    if (state) {
      const toSave = state.preMatchBackup
        ? restoreLineupSnapshot(state, state.preMatchBackup)
        : state;
      saveCareerState(activeSlotId, toSave);
    }
    setPendingMatch(null);
    setState(null);
  };

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab, match !== null]);

  const isNationalOnly = state?.mode === 'national';
  const hasIntl = Boolean(state?.intl);

  const navItems = useMemo(() => {
    return [
      { id: 0, label: 'Menu', Icon: Menu },
      { id: 1, label: 'Kadra', Icon: Users },
      { id: 4, label: 'Tabele', Icon: Trophy },
      { id: 2, label: 'Rynek', Icon: ArrowLeftRight },
      { id: 7, label: 'Finanse', Icon: PieChart },
      { id: 8, label: 'Rezerwy', Icon: Layers },
    ];
  }, []);

  // Allow Q / E keyboard switching between FC top console tabs
  useEffect(() => {
    if (!state || match || pendingMatch || showKits || showDeadline) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'q' || e.key === 'Q') {
        setTab((prev) => {
          const idx = navItems.findIndex((x) => x.id === prev);
          const nextIdx = (idx - 1 + navItems.length) % navItems.length;
          return navItems[nextIdx].id;
        });
      } else if (e.key === 'e' || e.key === 'E') {
        setTab((prev) => {
          const idx = navItems.findIndex((x) => x.id === prev);
          const nextIdx = (idx + 1) % navItems.length;
          return navItems[nextIdx].id;
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state, match, pendingMatch, showKits, showDeadline, navItems]);

  if (!state) {
    return (
      <TitleScreenManager
        onStartGame={(nextState, slotId) => {
          if (slotId) setActiveSlotId(slotId);
          setState(
            nextState.preMatchBackup
              ? restoreLineupSnapshot(nextState, nextState.preMatchBackup)
              : nextState
          );
        }}
      />
    );
  }

  const me = state.club;
  const club = CLUBS[me];
  const natDef = isNationalOnly && state.intl ? getNation(state.intl.nationCode) : null;
  const leagueSquad = state.squads[me] || [];
  const openWindow = isWindowOpen(state);
  const windowInfo = getWindowCountdown(state);

  const handleSell = (p: Player, demand: SellDemand) => {
    if (leagueSquad.length <= 14) {
      setErr('Kadra jest zbyt mała, aby sprzedać kolejnego zawodnika (min. 14).');
      return;
    }
    setState(finalizeSellTransfer(state, p, demand));
  };

  const handleOpenDeadline = () => {
    if (!state.deadline || state.deadline.round !== state.round) {
      setState({ ...state, deadline: createDeadlineDay(state) });
    }
    setShowDeadline(true);
  };

  const handleSaveKits = (kits: ClubKits) => {
    setState({ ...state, kits });
    setShowKits(false);
  };

  const handleRequestClubMatch = (fx: [string, string]) => {
    if (state.intl?.callupPendingBreak) {
      setTab(6);
      setErr('Najpierw zatwierdź obowiązkowe powołania na przerwę reprezentacyjną.');
      return;
    }
    setPendingMatch({ kind: 'club', fixture: fx });
  };

  const handleStartIntlMatch = () => {
    if (!state.intl) return;
    if (state.intl.callupConfirmed === false || state.intl.callupPendingBreak) {
      setTab(6);
      setErr('Przed rozpoczęciem zgrupowania musisz zatwierdzić powołania (23–26 zdrowych zawodników).');
      return;
    }
    setPendingMatch({ kind: 'intl' });
  };

  const handleConfirmPreMatch = (payload: PreMatchConfirmPayload) => {
    if (!pendingMatch) return;
    const backup = state.preMatchBackup || captureLineupSnapshot(state);
    const sameForm = payload.form === state.form;

    if (pendingMatch.kind === 'intl') {
      const tempState: CareerState = {
        ...state,
        form: payload.form,
        style: payload.style,
        ins: payload.ins,
        ...(isNationalOnly
          ? {
              xi: payload.xi,
              bench: payload.bench ?? state.bench,
              tacticMode: sameForm ? state.tacticMode : 'fixed',
              customCoords: sameForm ? state.customCoords : undefined,
            }
          : {}),
        preMatchBackup: backup,
      };
      const { match: intlMatch, nextState } = createIntlMatch(tempState, payload.xi);
      setState(nextState);
      setMatch(intlMatch);
      setPendingMatch(null);
      return;
    }

    const tempState: CareerState = {
      ...state,
      xi: payload.xi,
      bench: payload.bench ?? state.bench,
      form: payload.form,
      style: payload.style,
      ins: payload.ins,
      tacticMode: sameForm ? state.tacticMode : 'fixed',
      customCoords: sameForm ? state.customCoords : undefined,
      preMatchBackup: backup,
    };
    setState(tempState);
    setMatch(startMatch(tempState, pendingMatch.fixture));
    setPendingMatch(null);
  };

  const handleAcceptIntlOffer = (code: string) => {
    const def = getNation(code);
    const intl = initIntlState(state, code);
    setState({
      ...state,
      intl,
      intlOffer: null,
      news: `Zostałeś także selekcjonerem reprezentacji ${def.name} ${def.flag}! Zakładka Kadra jest już dostępna.`,
    });
  };

  const handleFinishMatch = (
    home: string,
    away: string,
    ev: MatchEvent[],
    finishedMatch: MatchState
  ) => {
    const backup = state.preMatchBackup;
    if (finishedMatch.isIntl) {
      const advanced = advanceIntlAfterMatch(state, finishedMatch);
      const restored = backup ? restoreLineupSnapshot(advanced, backup) : advanced;
      setState(restored);
      setMatch(null);
      if (!isNationalOnly) setTab(6);
      return;
    }
    const rawNext = finishRound(state, home, away, ev, finishedMatch);
    const next = backup ? restoreLineupSnapshot(rawNext, backup) : rawNext;
    setState(next);
    setMatch(null);
    if (next.intl?.callupPendingBreak) {
      setTab(6);
      setErr('Przerwa reprezentacyjna! Zatwierdź powołania na zgrupowanie (23–26 zawodników).');
    } else if (isDeadlineDayRound(next) && (!next.deadline || next.deadline.round !== next.round)) {
      setState({ ...next, deadline: createDeadlineDay(next) });
      setShowDeadline(true);
    }
  };

  if (match) {
    return (
      <div className="min-h-screen bg-[#0A0D12] text-[#f4f7f5]">
        <MatchView
          state={state}
          onUpdateState={setState}
          match={match}
          onUpdateMatch={setMatch}
          onFinish={handleFinishMatch}
        />
      </div>
    );
  }

  let viewContent = null;
  if (state.trust <= 0) {
    viewContent = (
      <div className="max-w-lg mx-auto my-12 bg-[#12161e] border border-[#262e3d] rounded-lg p-8 text-center space-y-4">
        <ClubBadge id={me} custom={isNationalOnly ? null : state.crest} size={64} className="mx-auto" />
        <h2 className="font-display text-3xl text-[#f4f7f5]">
          {isNationalOnly ? 'Federacja kończy współpracę' : 'Zarząd kończy współpracę'}
        </h2>
        <p className="text-sm text-[#a9b4c4] leading-relaxed">
          {isNationalOnly
            ? `Zaufanie federacji dla reprezentacji ${natDef?.name || ''} spadło do zera.`
            : `Zaufanie zarządu w klubie ${club?.name || ''} spadło do zera lub zespół spadł z ligi.`}{' '}
          Rozpocznij nową karierę, aby ponownie usiąść na ławce trenerskiej.
        </p>
        <button
          type="button"
          onClick={() => setState(null)}
          className="h-11 px-6 rounded-md bg-[#39ff88] hover:bg-[#5cff9d] text-[#07110b] font-semibold text-sm transition-colors"
        >
          Nowa kariera
        </button>
      </div>
    );
  } else if (tab === 0) {
    viewContent = (
      <OfficeView
        state={state}
        onChangeState={setState}
        onStartMatch={handleRequestClubMatch}
        onByeRound={() => {
          if (state.intl?.callupPendingBreak) {
            setTab(6);
            setErr('Najpierw zatwierdź obowiązkowe powołania na przerwę reprezentacyjną.');
            return;
          }
          setState(finishRound(state, null, null, []));
        }}
        onEndSeason={() => {
          const prevLen = state.trophies.length;
          const next = advanceSeason(state);
          setState(next);
          if (next.trophies.length > prevLen) {
            setClubTrophiesCelebration(next.trophies.slice(prevLen));
          }
        }}
        onUploadCrest={(crest) => setState({ ...state, crest })}
        onResetCrest={() => setState({ ...state, crest: null })}
        onNewCareer={handleQuitToMenu}
        onImportCareer={(imported) => {
          setState(upgradeState(imported));
          setTab(0);
          setErr('');
        }}
        onError={setErr}
        onGoToTab={setTab}
        onOpenKits={() => setShowKits(true)}
        onOpenDeadline={handleOpenDeadline}
        onOpenSponsor={() => setShowSponsor(true)}
        onOpenFacilities={() => setShowFacilities(true)}
        onOpenPress={() => setShowPress(true)}
        onOpenDataPacks={() => setShowDataPacks(true)}
        onAcceptIntlOffer={handleAcceptIntlOffer}
        onDeclineIntlOffer={() => setState({ ...state, intlOffer: null })}
        onStartIntlMatch={handleStartIntlMatch}
        onStartNewIntlCycle={() => setState(startNewIntlCycle(state))}
        activeSlotId={activeSlotId}
        onQuitToMenu={handleQuitToMenu}
      />
    );
  } else if (tab === 1) {
    viewContent = (
      <SquadSuperTable
        state={state}
        onChange={setState}
        onSell={handleSell}
        windowOpen={openWindow}
        onStartMatch={handleRequestClubMatch}
        onStartIntlMatch={hasIntl ? handleStartIntlMatch : undefined}
        onOpenFacilities={() => setShowFacilities(true)}
        onOpenMenu={() => setTab(0)}
        onOpenKits={() => setShowKits(true)}
        onOpenAcademy={() => setTab(3)}
        onOpenSocial={() => setTab(5)}
        onOpenFinances={() => setTab(7)}
        onOpenNational={hasIntl ? () => setTab(6) : undefined}
      />
    );
  } else if (tab === 2 && !isNationalOnly) {
    viewContent = <MarketView state={state} onChange={setState} />;
  } else if (tab === 3 && !isNationalOnly) {
    viewContent = <AcademyView state={state} onChange={setState} />;
  } else if (tab === 4 && !isNationalOnly) {
    viewContent = <TableView state={state} />;
  } else if (tab === 7 && !isNationalOnly) {
    viewContent = (
      <FinancesView
        state={state}
        onOpenFacilities={() => setShowFacilities(true)}
        onOpenSponsor={() => setShowSponsor(true)}
      />
    );
  } else if (tab === 8 && !isNationalOnly) {
    viewContent = (
      <ReservesView
        state={state}
        onChange={setState}
        onOpenAcademy={() => setTab(3)}
      />
    );
  } else if (tab === 6 && hasIntl) {
    viewContent = (
      <NationalView
        state={state}
        onChange={(next) => {
          setState(next);
          if (next.intl?.callupConfirmed) setErr('');
        }}
        onStartIntlMatch={handleStartIntlMatch}
        mandatoryMode={Boolean(state.intl?.callupPendingBreak || state.intl?.callupConfirmed === false)}
      />
    );
  } else {
    viewContent = <SocialView state={state} onChange={setState} />;
  }

  return (
    <div className="min-h-screen bg-[#0A0D12] text-[#f4f7f5] flex flex-col">
      {/* Superkickoff Style Fixed Top 6-Icon Navigation Bar */}
      <header className="sticky top-0 z-30 pt-safe bg-[#0A0D12]/95 backdrop-blur-md border-b border-white/12">
        <div className="max-w-[1360px] mx-auto">
          <nav
            aria-label="Nawigacja główna"
            className="grid grid-cols-6 h-14 sm:h-15"
          >
            {navItems.map(({ id, label, Icon }) => {
              const active = tab === id || (id === 8 && tab === 3);
              const isMarket = id === 2;
              return (
                <button
                  key={id}
                  type="button"
                  title={label}
                  aria-label={label}
                  onClick={() => setTab(id)}
                  className={`relative h-full flex flex-col items-center justify-center gap-0.5 transition-colors focus-visible:outline-none ${
                    active ? 'text-[#A3E635]' : 'text-[#8f9db2] hover:text-[#f4f7f5]'
                  }`}
                >
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 inset-x-2 h-[3px] rounded-t bg-[#A3E635]"
                    />
                  )}
                  <span className="relative inline-flex items-center justify-center">
                    <Icon size={20} strokeWidth={active ? 2.4 : 1.9} />
                    {isMarket && !isNationalOnly && (
                      <span
                        className={`absolute -top-2 -right-4 px-1 min-w-[20px] h-[14px] rounded-full text-[8.5px] font-bold leading-none flex items-center justify-center tabular-nums border ${
                          openWindow
                            ? 'bg-emerald-500 text-[#0A0D12] border-emerald-300'
                            : 'bg-[#1e2636] text-amber-300 border-amber-400/50'
                        }`}
                      >
                        {windowInfo.shortBadge}
                      </span>
                    )}
                  </span>
                  <span className="text-[9.5px] sm:text-[10.5px] font-semibold leading-none tracking-tight">
                    {label}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="flex-1 min-w-0 px-3 sm:px-6 lg:px-8 pt-4 sm:pt-5 pb-10">
        <div className="max-w-[1360px] mx-auto space-y-4">
          {err && (
            <div
              role="alert"
              className="bg-[#2b1518] border border-red-500/40 rounded-2xl px-4 py-3 text-sm text-red-200 flex items-center justify-between gap-3"
            >
              <span>{err}</span>
              <button
                type="button"
                onClick={() => setErr('')}
                className="text-xs text-red-300 hover:text-white whitespace-nowrap shrink-0"
              >
                Zamknij
              </button>
            </div>
          )}

          {viewContent}
        </div>
      </main>

      {showKits && !isNationalOnly && (
        <KitEditorModal
          state={state}
          onSave={handleSaveKits}
          onClose={() => setShowKits(false)}
        />
      )}

      {showDeadline && state.deadline && (
        <DeadlineDayModal
          state={state}
          onUpdateState={setState}
          onClose={() => setShowDeadline(false)}
        />
      )}

      {showSponsor && !isNationalOnly && state.sponsorOffers && (
        <SponsorSheet
          open={showSponsor}
          state={state}
          offers={state.sponsorOffers}
          onSelect={(offer) => {
            setState(selectSponsorOffer(state, offer));
            setShowSponsor(false);
          }}
          onClose={() => setShowSponsor(false)}
        />
      )}

      {showFacilities && !isNationalOnly && (
        <FacilitiesSheet
          open={showFacilities}
          state={state}
          onChange={setState}
          onClose={() => setShowFacilities(false)}
        />
      )}

      {showPress && state.pressPending && (
        <PressConferenceSheet
          conference={state.pressPending}
          onAnswer={(opt) => {
            setState(resolvePressConference(state, opt));
            setShowPress(false);
          }}
          onClose={() => setShowPress(false)}
        />
      )}

      <DataPacksSheet
        open={showDataPacks}
        onClose={() => setShowDataPacks(false)}
        activeLeagueId={isNationalOnly ? undefined : state.league}
      />

      {pendingMatch && (
        <PreMatchLineupModal
          key={`${pendingMatch.kind}-${pendingMatch.kind === 'club' ? pendingMatch.fixture.join('-') : state.intl?.nationCode || 'intl'}-${state.round}`}
          open
          state={state}
          kind={pendingMatch.kind}
          fixture={pendingMatch.kind === 'club' ? pendingMatch.fixture : undefined}
          onCancel={() => setPendingMatch(null)}
          onConfirm={handleConfirmPreMatch}
          onSavePresets={(lineupPresets) =>
            setState((prev) => (prev ? { ...prev, lineupPresets } : prev))
          }
        />
      )}

      {clubTrophiesCelebration && clubTrophiesCelebration.length > 0 && (
        <>
          <ConfettiOverlay active />
          <div
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md grid place-items-center p-4 fc-fade-enter"
            role="dialog"
            aria-modal="true"
            aria-label="Ceremonia wręczenia trofeum"
          >
            <div className="fc-sheet-enter w-full max-w-md rounded-3xl bg-gradient-to-b from-[#1a2230] to-[#0A0D12] border border-[#A3E635]/50 p-6 space-y-5 shadow-2xl text-center">
              <div className="w-16 h-16 mx-auto rounded-full bg-[#A3E635]/15 border border-[#A3E635]/60 grid place-items-center text-[#A3E635]">
                <Trophy size={32} />
              </div>
              <div className="space-y-1">
                <div className="text-xs font-bold uppercase tracking-wider text-[#A3E635]">
                  Ceremonia końcowa · {club?.name}
                </div>
                <h2 className="font-display text-3xl text-[#f4f7f5]">
                  Historyczny sukces!
                </h2>
              </div>
              <div className="space-y-2">
                {clubTrophiesCelebration.map((t, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl bg-[#131822] border border-amber-400/40 px-4 py-3 text-sm font-semibold text-[#f4f7f5] flex items-center justify-center gap-2"
                  >
                    <Trophy size={16} className="text-amber-400 shrink-0" />
                    <span>{t}</span>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setClubTrophiesCelebration(null)}
                className="w-full h-12 rounded-2xl bg-[#A3E635] hover:bg-[#b8f052] text-[#0A0D12] font-display text-xl tracking-wide"
              >
                Odbierz puchar i nowy sezon
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
