import { useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  Award,
  BellRing,
  Building2,
  Calculator,
  CheckCircle2,
  ChevronRight,
  Clock,
  Cloud,
  Eye,
  Flag,
  GraduationCap,
  Home,
  MessageSquare,
  Mic,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Shirt,
  Trophy,
  Upload,
  Users,
} from 'lucide-react';
import { CLUBS, LEAGUES, formatMoney, formatSeason } from '../game/data';
import { useDataPacks } from '../game/dataPacks';
import { isDeadlineDayRound } from '../game/deadline';
import {
  STADIUM_BANNER_SRC,
  getFixtures,
  isWindowOpen,
  recalculateMarketValues,
  sortedTableIds,
  syncLatestSquads,
  totalRounds,
  totalWages,
} from '../game/engine';
import { defaultKitsForClub } from '../game/kits';
import { getNation, getNextIntlOpponent } from '../game/nations';
import {
  DEFAULT_FACILITIES,
  evaluateBoardGoalStatus,
  generateBoardGoal,
} from '../game/office_features';
import { analyzeNextOpponent } from '../game/tactics';
import { respondToIncomingOffer } from '../game/transfers';
import type { CareerState } from '../game/types';
import { CareerBackupPanel } from './CareerBackupPanel';
import { ClubBadge } from './ClubBadge';
import { MomentumBadge } from './MomentumBadge';
import { MeterBar } from './PlayerCard';

function shortCounterLabel(recommendedCounter: string): string {
  const lower = recommendedCounter.toLowerCase();
  if (lower.includes('szeroko')) return 'Szeroka gra';
  if (lower.includes('za plecy')) return 'Piłki za plecy';
  if (lower.includes('gegenpressing')) return 'Gegenpressing';
  if (lower.includes('średni blok')) return 'Średni blok';
  if (lower.includes('na ścianę')) return 'Atak pozycyjny';
  return 'Zrównoważona gra';
}

interface OfficeViewProps {
  state: CareerState;
  onChangeState: (next: CareerState) => void;
  onStartMatch: (fixture: [string, string]) => void;
  onByeRound: () => void;
  onEndSeason: () => void;
  onUploadCrest: (dataUrl: string) => void;
  onResetCrest: () => void;
  onNewCareer: () => void;
  onImportCareer: (next: CareerState) => void;
  onError: (msg: string) => void;
  onGoToTab: (tab: number) => void;
  onOpenKits: () => void;
  onOpenDeadline: () => void;
  onOpenSponsor: () => void;
  onOpenFacilities: () => void;
  onOpenPress: () => void;
  onOpenDataPacks: () => void;
  onAcceptIntlOffer: (code: string) => void;
  onDeclineIntlOffer: () => void;
  onStartIntlMatch: () => void;
  onStartNewIntlCycle: () => void;
  activeSlotId?: string;
  onQuitToMenu?: () => void;
}

export function OfficeView({
  state,
  onChangeState,
  onStartMatch,
  onByeRound,
  onEndSeason,
  onUploadCrest,
  onResetCrest,
  onNewCareer,
  onImportCareer,
  onError,
  onGoToTab,
  onOpenKits,
  onOpenDeadline,
  onOpenSponsor,
  onOpenFacilities,
  onOpenPress,
  onOpenDataPacks,
  onAcceptIntlOffer,
  onDeclineIntlOffer,
  onStartIntlMatch,
  onStartNewIntlCycle,
  activeSlotId,
  onQuitToMenu,
}: OfficeViewProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [squadsSynced, setSquadsSynced] = useState(false);
  const [valuesRecalculated, setValuesRecalculated] = useState(false);
  const { downloadedCount, totalLeagues } = useDataPacks();

  const handleSyncSquads = () => {
    onChangeState(syncLatestSquads(state));
    setSquadsSynced(true);
    window.setTimeout(() => setSquadsSynced(false), 3500);
  };

  const handleRecalcValues = () => {
    onChangeState(recalculateMarketValues(state));
    setValuesRecalculated(true);
    window.setTimeout(() => setValuesRecalculated(false), 3500);
  };

  if (state.mode === 'national' && state.intl) {
    const intl = state.intl;
    const def = getNation(intl.nationCode);
    const nextOpp = intl.stage !== 'done' ? getNextIntlOpponent(intl) : null;
    const oppDef = nextOpp ? getNation(nextOpp.code) : null;
    const squad = state.squads[state.club] || [];
    const injuredCount = squad.filter((p) => p.inj > 0).length;
    const latestPost = (state.socialFeed || [])[0];

    const xiPlayers = state.xi
      .map((id) => (id ? squad.find((p) => p.id === id) : undefined))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
    const avgXiOvr = xiPlayers.length
      ? Math.round(xiPlayers.reduce((sum, p) => sum + p.o, 0) / xiPlayers.length)
      : 0;
    const readyCount = xiPlayers.length;

    return (
      <div className="space-y-3 sm:space-y-4 fc-view-enter">
        {/* Compact Hero Match Card (National Mode) */}
        <section
          className="relative rounded-3xl overflow-hidden border border-white/12 bg-[#131822] shadow-xl"
          style={{
            backgroundImage: `linear-gradient(135deg, ${def.color1}35 0%, #131822 52%, ${oppDef?.color1 ? `${oppDef.color1}28` : '#0A0D12'} 100%)`,
          }}
        >
          <img
            src={STADIUM_BANNER_SRC}
            alt="Stadion reprezentacyjny"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-22"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = 'none';
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0A0D12] via-[#0A0D12]/65 to-[#0A0D12]/30" />

          <div className="relative px-4 sm:px-6 pt-3.5 pb-2 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[11px] sm:text-xs text-[#c7d1de] tabular-nums leading-snug">
            <span className="font-medium">
              {def.federation} · Cykl {intl.cycleYear || 1}/4
            </span>
            <span className="text-[#A3E635] font-semibold">
              {intl.tournamentName} · {intl.squadIds.length}/26
            </span>
          </div>

          <div className="relative px-3.5 sm:px-6 py-3 sm:py-4">
            {nextOpp && oppDef ? (
              <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-2 sm:gap-5">
                <div className="flex flex-col items-center text-center min-w-0">
                  <div className="h-[52px] sm:h-[68px] flex items-center justify-center">
                    <ClubBadge
                      id={`NAT:${def.code}`}
                      size={68}
                      className="!w-[52px] !h-[52px] sm:!w-[68px] sm:!h-[68px]"
                    />
                  </div>
                  <div className="mt-1.5 font-display text-[17px] sm:text-2xl leading-[1.08] text-[#f4f7f5] line-clamp-2 break-words">
                    {def.flag} {def.name}
                  </div>
                  <div className="text-[10px] sm:text-xs text-[#9ca8ba] mt-0.5 tabular-nums">
                    Rep. {def.reputation}
                  </div>
                </div>

                <div className="text-center self-center px-0.5">
                  <div className="font-display text-2xl sm:text-4xl text-[#A3E635] leading-none">
                    VS
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-[#b8c4d4] mt-1 whitespace-nowrap">
                    {nextOpp.label}
                  </div>
                </div>

                <div className="flex flex-col items-center text-center min-w-0">
                  <div className="h-[52px] sm:h-[68px] flex items-center justify-center">
                    <ClubBadge
                      id={`NAT:${oppDef.code}`}
                      size={68}
                      className="!w-[52px] !h-[52px] sm:!w-[68px] sm:!h-[68px]"
                    />
                  </div>
                  <div className="mt-1.5 font-display text-[17px] sm:text-2xl leading-[1.08] text-[#f4f7f5] line-clamp-2 break-words">
                    {oppDef.flag} {oppDef.name}
                  </div>
                  <div className="text-[10px] sm:text-xs text-[#9ca8ba] mt-0.5 tabular-nums">
                    Rep. {oppDef.reputation}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3.5 py-2">
                <ClubBadge id={`NAT:${def.code}`} size={58} />
                <div className="min-w-0">
                  <h1 className="font-display text-2xl sm:text-3xl text-[#f4f7f5] leading-tight">
                    Koniec cyklu turniejowego
                  </h1>
                  <p className="text-xs sm:text-sm text-[#b8c4d4] mt-1">
                    {intl.lastSummary || 'Rozpocznij kolejny cykl reprezentacyjny.'}
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="relative px-3.5 sm:px-6 pb-3.5 sm:pb-4 space-y-2">
            {intl.stage === 'done' ? (
              <button
                type="button"
                onClick={onStartNewIntlCycle}
                className="fc-tile w-full h-11 sm:h-12 px-5 rounded-2xl bg-[#A3E635] hover:bg-[#b8f052] text-[#0A0D12] font-display text-xl sm:text-2xl tracking-wide flex items-center justify-center gap-2"
              >
                NASTĘPNY SEZON CYKLU ({(((intl.cycleYear || 1) % 4) + 1)}/4)
                <ChevronRight size={20} />
              </button>
            ) : intl.callupConfirmed === false ? (
              <button
                type="button"
                onClick={() => onGoToTab(6)}
                className="fc-tile w-full h-11 sm:h-12 px-5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-[#0A0D12] font-display text-xl sm:text-2xl tracking-wide flex items-center justify-center gap-2"
              >
                <Flag size={18} />
                POWOŁAJ KADRĘ (23–26)
              </button>
            ) : (
              <button
                type="button"
                onClick={onStartIntlMatch}
                className="fc-tile w-full h-11 sm:h-12 px-5 rounded-2xl bg-gradient-to-r from-[#A3E635] to-[#10B981] text-[#0A0D12] font-display text-xl sm:text-2xl tracking-wide flex items-center justify-center gap-2 shadow-lg"
              >
                <Play size={18} fill="currentColor" />
                ROZEGRAJ MECZ
              </button>
            )}
          </div>
        </section>

        {/* Symmetrical Bento Grid (National Mode) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5 items-stretch">
          <button
            type="button"
            onClick={() => onGoToTab(6)}
            className="fc-tile fc-card rounded-2xl p-3 sm:p-4 text-left flex flex-col justify-between gap-2 min-h-[104px]"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[#A3E635]">
                <Flag size={14} />
                Kadra
              </span>
              <ChevronRight size={14} className="text-[#7b8799] shrink-0" />
            </div>
            <div>
              <div className="font-display text-2xl text-[#f4f7f5] leading-none tabular-nums">
                Dyw. {intl.nlDivision || 'B'}
              </div>
              <div className="text-[11px] text-[#9ca8ba] mt-1 tabular-nums">
                {intl.squadIds.length}/26 · Zgranie {intl.chemistry ?? 68}%
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onGoToTab(1)}
            className="fc-tile fc-card rounded-2xl p-3 sm:p-4 text-left flex flex-col justify-between gap-2 min-h-[104px]"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-400">
                <Users size={14} />
                Skład
              </span>
              <ChevronRight size={14} className="text-[#7b8799] shrink-0" />
            </div>
            <div>
              <div className="font-display text-xl sm:text-2xl text-[#f4f7f5] leading-none tabular-nums">
                {state.form} · <span className="text-[#A3E635]">{avgXiOvr}</span>
              </div>
              <div
                className={`text-[11px] mt-1 flex items-center gap-1 tabular-nums ${
                  readyCount >= 11 && injuredCount === 0 ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {readyCount >= 11 && injuredCount === 0 ? (
                  <CheckCircle2 size={12} className="shrink-0" />
                ) : (
                  <AlertCircle size={12} className="shrink-0" />
                )}
                <span className="truncate">
                  {injuredCount > 0 ? `${injuredCount} kontuzji` : `${readyCount}/11 gotowych`}
                </span>
              </div>
            </div>
          </button>

          <div className="fc-card rounded-2xl p-3 sm:p-4 flex flex-col justify-between gap-2 min-h-[104px]">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-300">
              <ShieldCheck size={14} />
              Federacja
            </span>
            <div className="space-y-1.5">
              <div>
                <div className="flex justify-between text-[10px] tabular-nums mb-0.5">
                  <span className="text-[#9ca8ba]">Zaufanie</span>
                  <span className="text-[#f4f7f5] font-semibold">{intl.fedTrust}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#A3E635]"
                    style={{ width: `${Math.max(0, Math.min(100, intl.fedTrust))}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-[10px] tabular-nums mb-0.5">
                  <span className="text-[#9ca8ba]">Kibice</span>
                  <span className="text-[#f4f7f5] font-semibold">{intl.fanSupport}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-400"
                    style={{ width: `${Math.max(0, Math.min(100, intl.fanSupport))}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onGoToTab(5)}
            className="fc-tile fc-card rounded-2xl p-3 sm:p-4 text-left flex flex-col justify-between gap-1.5 min-h-[104px]"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="flex items-center gap-1.5 text-[11px] font-semibold text-sky-400">
                <MessageSquare size={14} />
                Wiadomości
              </span>
              <ChevronRight size={14} className="text-[#7b8799] shrink-0" />
            </div>
            <p className="text-[11px] text-[#d5dde8] leading-snug line-clamp-3">
              {latestPost ? latestPost.text : state.news}
            </p>
            <div className="text-[10px] text-[#7b8799] truncate">
              {latestPost ? latestPost.author : 'Biuro prasowe'}
            </div>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <section className="fc-card rounded-2xl p-5 space-y-4">
            <h2 className="font-display text-xl text-[#f4f7f5]">Zaufanie i poparcie</h2>
            <MeterBar
              label={`Zaufanie federacji (${def.federation})`}
              value={intl.fedTrust}
              hint="Dobre wyniki w eliminacjach i turnieju umacniają Twoją pozycję."
            />
            <MeterBar
              label="Poparcie kibiców"
              value={intl.fanSupport}
              hint="Zwycięstwa i trafione naturalizacje podnoszą entuzjazm w kraju."
            />
          </section>

          <section className="fc-card rounded-2xl p-5 flex flex-col justify-between gap-4">
            <div className="space-y-1.5">
              <h2 className="font-display text-xl text-[#f4f7f5]">Komunikat federacji</h2>
              <p className="text-sm text-[#c7d1de] leading-relaxed">{state.news}</p>
            </div>
            <button
              type="button"
              onClick={onOpenDataPacks}
              className="fc-tile w-full h-11 px-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-medium text-[#f4f7f5] flex items-center justify-between"
            >
              <span className="flex items-center gap-2.5">
                <Cloud size={16} className="text-[#A3E635]" />
                Paczki Danych (Herby i Twarze)
              </span>
              <span className="text-xs font-semibold text-[#A3E635] tabular-nums">
                {downloadedCount}/{totalLeagues}
              </span>
            </button>

            <button
              type="button"
              onClick={handleSyncSquads}
              className="fc-tile w-full h-11 px-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-medium text-[#f4f7f5] flex items-center justify-between"
            >
              <span className="flex items-center gap-2.5 truncate">
                <RefreshCw size={15} className="text-[#A3E635] shrink-0" />
                <span className="truncate">Zsynchronizuj aktualne składy 2026/27</span>
              </span>
              {squadsSynced && (
                <span className="text-xs font-semibold text-emerald-400 shrink-0 ml-2">
                  Gotowe
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={handleRecalcValues}
              className="fc-tile w-full h-11 px-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-medium text-[#f4f7f5] flex items-center justify-between"
            >
              <span className="flex items-center gap-2.5 truncate">
                <Calculator size={15} className="text-[#A3E635] shrink-0" />
                <span className="truncate">Przelicz wyceny (Transfermarkt 2026/27)</span>
              </span>
              {valuesRecalculated && (
                <span className="text-xs font-semibold text-emerald-400 shrink-0 ml-2">
                  Gotowe
                </span>
              )}
            </button>

            <CareerBackupPanel
              state={state}
              activeSlotId={activeSlotId}
              onImportCareer={onImportCareer}
              onError={onError}
              onQuitToMenu={onQuitToMenu}
            />

            <div className="pt-3 border-t border-white/10">
              {confirmReset ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-[#d5dde8]">Usunąć obecny zapis?</span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onNewCareer();
                        setConfirmReset(false);
                      }}
                      className="h-9 px-3 rounded-xl bg-red-500 hover:bg-red-400 text-white text-xs font-semibold"
                    >
                      Usuń
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="h-9 px-3 rounded-xl bg-white/10 text-[#f4f7f5] text-xs font-medium"
                    >
                      Anuluj
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="w-full h-10 px-3 rounded-xl bg-white/6 hover:bg-white/12 text-xs font-medium text-[#d5dde8] flex items-center justify-center gap-2 transition-colors"
                >
                  <RotateCcw size={14} />
                  Nowa kariera
                </button>
              )}
            </div>
          </section>
        </div>
      </div>
    );
  }

  const me = state.club;
  const club = CLUBS[me];
  const league = LEAGUES[state.league];
  const roundsTotal = totalRounds(state.league);
  const order = sortedTableIds(state.table);
  const place = order.indexOf(me) + 1;
  const myPts = state.table[me]?.[6] ?? 0;
  const seasonOver = state.round >= roundsTotal;
  const fixture = !seasonOver
    ? getFixtures(state, state.round).find((pair) => pair.includes(me)) || null
    : null;
  const oppId = fixture ? fixture.find((t) => t !== me) || null : null;
  const isHome = fixture ? fixture[0] === me : false;
  const readyCount = state.xi.filter(Boolean).length;
  const wages = totalWages(state);
  const recentForm = (state.history || []).slice(-5);
  const openWindow = isWindowOpen(state);
  const squad = state.squads[me] || [];
  const injuredCount = squad.filter((p) => p.inj > 0).length;
  const latestPost = (state.socialFeed || [])[0];

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const img = new Image();
    const reader = new FileReader();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const k = 160 / Math.max(img.width, img.height);
      canvas.width = Math.max(1, Math.round(img.width * k));
      canvas.height = Math.max(1, Math.round(img.height * k));
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        onUploadCrest(canvas.toDataURL());
      }
    };
    img.onerror = () =>
      onError('Nie udało się odczytać obrazu. Wybierz plik PNG lub JPG.');
    reader.onload = () => {
      if (typeof reader.result === 'string') img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const deadlineRound = isDeadlineDayRound(state);
  const clubKits = state.kits || defaultKitsForClub(club);
  const suspendedCount = squad.filter((p) => (p.susp ?? 0) > 0).length;
  const scouting = oppId ? analyzeNextOpponent(state, oppId) : null;
  const fac = state.facilities || DEFAULT_FACILITIES;
  const incomingOffers = state.incomingOffers || [];
  const shortlistAlerts = state.shortlistAlerts || [];

  const homeColor = fixture ? CLUBS[fixture[0]]?.primary : club.primary;
  const awayColor = fixture ? CLUBS[fixture[1]]?.primary : club.secondary;
  const myRow = state.table[me];
  const myGf = myRow?.[4] ?? 0;
  const myGa = myRow?.[5] ?? 0;
  const myGd = myGf - myGa;
  const xiPlayers = state.xi
    .map((id) => (id ? squad.find((p) => p.id === id) : undefined))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));
  const avgXiOvr = xiPlayers.length
    ? Math.round(xiPlayers.reduce((sum, p) => sum + p.o, 0) / xiPlayers.length)
    : 0;
  const xiUnavailableCount = xiPlayers.filter((p) => p.inj > 0 || (p.susp ?? 0) > 0).length;
  const boardGoal = state.boardGoal || generateBoardGoal(me, state.league, state.season);
  const goalStatus = evaluateBoardGoalStatus(boardGoal, place);
  const goalDotClass =
    goalStatus.tone === 'good'
      ? 'bg-emerald-400'
      : goalStatus.tone === 'warn'
        ? 'bg-amber-400'
        : 'bg-red-400';
  const currentRoundNum = Math.min(roundsTotal, state.round + 1);
  const formDots = Array.from({ length: 5 }, (_, idx) => {
    const startIdx = Math.max(0, 5 - recentForm.length);
    return idx < startIdx ? null : recentForm[idx - startIdx] || null;
  });
  const readinessOk = readyCount >= 11 && xiUnavailableCount === 0;
  const readinessLabel =
    readyCount < 11
      ? `${readyCount}/11 gotowych`
      : xiUnavailableCount > 0
        ? `${xiUnavailableCount} niedost. w XI`
        : '11/11 gotowych';

  const scrollToFinances = () => {
    document.getElementById('finanse-biuro')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="space-y-3 sm:space-y-4 fc-view-enter">
      {/* Main Hero Match Card — Compact & Symmetrical 3-Column Layout */}
      <section
        className="relative rounded-3xl overflow-hidden border border-white/12 bg-[#131822] shadow-xl"
        style={{
          backgroundImage: `linear-gradient(135deg, ${homeColor}38 0%, #131822 50%, ${awayColor}30 100%)`,
        }}
      >
        <img
          src={STADIUM_BANNER_SRC}
          alt="Stadion w dniu meczowym"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-24"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.display = 'none';
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0A0D12] via-[#0A0D12]/65 to-[#0A0D12]/30" />

        {/* Top Meta Bar: League, Season 2026/27, Round & Home Advantage */}
        <div className="relative px-3.5 sm:px-6 pt-3.5 pb-2 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[11px] sm:text-xs tabular-nums leading-snug">
          <span className="font-medium text-[#d5dde8]">
            {league.name} · {formatSeason(state.season)}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="font-semibold text-[#c7d1de]">
              Kolejka {currentRoundNum}/{roundsTotal}
            </span>
            {isHome ? (
              <span
                title="Atut własnego boiska: +2 do efektywnego OVR"
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-sky-500/15 border border-sky-400/40 text-sky-300 text-[10px] font-semibold leading-none whitespace-nowrap"
              >
                <Home size={10} />
                Dom +2
              </span>
            ) : fixture ? (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-white/8 border border-white/15 text-[#b8c4d4] text-[10px] font-medium leading-none whitespace-nowrap">
                Wyjazd
              </span>
            ) : (
              <span className="text-[#A3E635] font-semibold">{place}. miejsce</span>
            )}
          </div>
        </div>

        {/* Strict 3-Column Symmetrical Matchup */}
        <div className="relative px-3.5 sm:px-6 py-3 sm:py-4">
          {fixture && oppId ? (
            <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-2 sm:gap-5">
              <div className="flex flex-col items-center text-center min-w-0">
                <div className="h-[52px] sm:h-[68px] flex items-center justify-center">
                  <ClubBadge
                    id={fixture[0]}
                    custom={fixture[0] === me ? state.crest : null}
                    size={68}
                    className="!w-[52px] !h-[52px] sm:!w-[68px] sm:!h-[68px]"
                  />
                </div>
                <div className="mt-1.5 font-display text-[17px] sm:text-[26px] leading-[1.08] text-[#f4f7f5] line-clamp-2 break-words">
                  {CLUBS[fixture[0]].name}
                </div>
                <div className="text-[10px] sm:text-xs text-[#9ca8ba] mt-0.5 tabular-nums">
                  OVR {CLUBS[fixture[0]].ovr}
                </div>
                <MomentumBadge state={state} clubId={fixture[0]} align="center" />
              </div>

              <div className="text-center self-center px-1">
                <div className="font-display text-2xl sm:text-4xl text-[#A3E635] leading-none">
                  VS
                </div>
              </div>

              <div className="flex flex-col items-center text-center min-w-0">
                <div className="h-[52px] sm:h-[68px] flex items-center justify-center">
                  <ClubBadge
                    id={fixture[1]}
                    custom={fixture[1] === me ? state.crest : null}
                    size={68}
                    className="!w-[52px] !h-[52px] sm:!w-[68px] sm:!h-[68px]"
                  />
                </div>
                <div className="mt-1.5 font-display text-[17px] sm:text-[26px] leading-[1.08] text-[#f4f7f5] line-clamp-2 break-words">
                  {CLUBS[fixture[1]].name}
                </div>
                <div className="text-[10px] sm:text-xs text-[#9ca8ba] mt-0.5 tabular-nums">
                  OVR {CLUBS[fixture[1]].ovr}
                </div>
                <MomentumBadge state={state} clubId={fixture[1]} align="center" />
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3.5 py-2">
              <ClubBadge id={me} custom={state.crest} size={58} />
              <div className="min-w-0">
                <h1 className="font-display text-2xl sm:text-3xl text-[#f4f7f5] leading-tight">
                  {seasonOver ? 'Koniec sezonu' : 'Pauza w kolejce'}
                </h1>
                <p className="text-xs sm:text-sm text-[#b8c4d4] mt-1">
                  {seasonOver
                    ? `${club.name} kończy rozgrywki na ${place}. miejscu.`
                    : 'Zespół ma czas na regenerację przed kolejnym spotkaniem.'}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Concise Single-Line Opponent Analysis + Primary Match CTA */}
        <div className="relative px-3.5 sm:px-6 pb-3.5 sm:pb-4 space-y-2">
          {scouting && (
            <div
              title={`${scouting.hint}${scouting.detailedTip ? ` ${scouting.detailedTip}` : ''}`}
              className="rounded-xl bg-[#0A0D12]/80 border border-white/10 px-3 py-1.5 flex items-center justify-center gap-1.5 text-[11px] leading-tight min-w-0"
            >
              <Eye size={12} className="text-[#A3E635] shrink-0" />
              <span className="truncate text-[#d5dde8]">
                Rywal: <b className="text-[#f4f7f5]">{scouting.oppStyle}</b> · Zalecane:{' '}
                <b className="text-[#A3E635]">{shortCounterLabel(scouting.recommendedCounter)}</b>
              </span>
            </div>
          )}

          {seasonOver ? (
            <button
              type="button"
              onClick={onEndSeason}
              className="fc-tile w-full h-11 sm:h-12 px-5 rounded-2xl bg-gradient-to-r from-[#A3E635] to-[#10B981] text-[#0A0D12] font-display text-xl sm:text-2xl tracking-wide flex items-center justify-center gap-2 shadow-lg"
            >
              ZAKOŃCZ SEZON
              <ChevronRight size={20} />
            </button>
          ) : !fixture ? (
            <button
              type="button"
              onClick={onByeRound}
              className="fc-tile w-full h-11 sm:h-12 px-5 rounded-2xl bg-[#A3E635] hover:bg-[#b8f052] text-[#0A0D12] font-display text-xl sm:text-2xl tracking-wide flex items-center justify-center gap-2"
            >
              NASTĘPNA KOLEJKA
              <ChevronRight size={20} />
            </button>
          ) : (
            <button
              type="button"
              disabled={readyCount < 11}
              onClick={() => onStartMatch(fixture)}
              className="fc-tile w-full h-11 sm:h-12 px-5 rounded-2xl bg-gradient-to-r from-[#A3E635] to-[#10B981] disabled:opacity-40 text-[#0A0D12] font-display text-xl sm:text-2xl tracking-wide flex items-center justify-center gap-2 shadow-lg"
            >
              <Play size={18} fill="currentColor" />
              ROZEGRAJ MECZ
            </button>
          )}
        </div>
      </section>

      {/* Symmetrical Bento Grid Directly Below Hero Match Card (2x2 on mobile, 4-col on desktop) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5 items-stretch">
        {/* Kafelek 1: Tabela */}
        <button
          type="button"
          onClick={() => onGoToTab(4)}
          className="fc-tile fc-card rounded-2xl p-3 sm:p-4 text-left flex flex-col justify-between gap-2 min-h-[108px]"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[#A3E635]">
              <Trophy size={14} className="shrink-0" />
              Tabela
            </span>
            <ChevronRight size={14} className="text-[#7b8799] shrink-0" />
          </div>
          <div>
            <div className="flex items-baseline gap-1 tabular-nums">
              <span className="font-display text-[28px] sm:text-3xl leading-none text-[#f4f7f5]">
                {place}.
              </span>
              <span className="text-[11px] text-[#9ca8ba]">miejsce</span>
            </div>
            <div className="text-[11px] text-[#c7d1de] mt-0.5 tabular-nums truncate">
              <b className="text-[#f4f7f5]">{myPts} pkt</b> · {myGd >= 0 ? `+${myGd}` : myGd} br.
            </div>
          </div>
          <div className="flex items-center gap-1.5" aria-label="Forma ostatnich 5 meczów">
            {formDots.map((rec, idx) => {
              const dotClass = !rec
                ? 'bg-white/10 border border-white/15'
                : rec.outcome === 'W'
                  ? 'bg-[#10B981]'
                  : rec.outcome === 'R'
                    ? 'bg-slate-400'
                    : 'bg-red-500';
              const label = !rec
                ? 'Brak meczu'
                : rec.outcome === 'W'
                  ? `Wygrana ${rec.hg}:${rec.ag}`
                  : rec.outcome === 'R'
                    ? `Remis ${rec.hg}:${rec.ag}`
                    : `Porażka ${rec.hg}:${rec.ag}`;
              return (
                <span
                  key={idx}
                  title={label}
                  className={`w-2.5 h-2.5 rounded-full shrink-0 ${dotClass}`}
                />
              );
            })}
            <span className="text-[10px] text-[#7b8799] ml-auto">5 ost.</span>
          </div>
        </button>

        {/* Kafelek 2: Skład i Taktyka */}
        <button
          type="button"
          onClick={() => onGoToTab(1)}
          className="fc-tile fc-card rounded-2xl p-3 sm:p-4 text-left flex flex-col justify-between gap-2 min-h-[108px]"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-400 min-w-0">
              <Users size={14} className="shrink-0" />
              <span className="truncate">Skład i Taktyka</span>
            </span>
            <ChevronRight size={14} className="text-[#7b8799] shrink-0" />
          </div>
          <div>
            <div className="font-display text-[26px] sm:text-3xl leading-none text-[#f4f7f5] tabular-nums">
              {state.form}
            </div>
            <div className="text-[11px] text-[#c7d1de] mt-0.5 tabular-nums">
              Śr. OVR <b className="text-[#A3E635]">{avgXiOvr}</b>
            </div>
          </div>
          <div
            className={`text-[11px] font-medium flex items-center gap-1 min-w-0 tabular-nums ${
              readinessOk ? 'text-emerald-400' : 'text-red-400'
            }`}
          >
            {readinessOk ? (
              <CheckCircle2 size={13} className="shrink-0" />
            ) : (
              <AlertCircle size={13} className="shrink-0" />
            )}
            <span className="truncate">{readinessLabel}</span>
          </div>
        </button>

        {/* Kafelek 3: Finanse i Zarząd */}
        <button
          type="button"
          onClick={scrollToFinances}
          className="fc-tile fc-card rounded-2xl p-3 sm:p-4 text-left flex flex-col justify-between gap-1.5 min-h-[108px]"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-300 min-w-0">
              <ShieldCheck size={14} className="shrink-0" />
              <span className="truncate">Finanse i Zarząd</span>
            </span>
            <ChevronRight size={14} className="text-[#7b8799] shrink-0" />
          </div>
          <div className="space-y-1.5">
            <div>
              <div className="flex items-center justify-between text-[10px] tabular-nums mb-0.5">
                <span className="text-[#9ca8ba]">Zaufanie</span>
                <span className="text-[#f4f7f5] font-semibold">{state.trust}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#A3E635]"
                  style={{ width: `${Math.max(0, Math.min(100, state.trust))}%` }}
                />
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between text-[10px] tabular-nums mb-0.5">
                <span className="text-[#9ca8ba]">Morale</span>
                <span className="text-[#f4f7f5] font-semibold">{state.morale}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#10B981]"
                  style={{ width: `${Math.max(0, Math.min(100, state.morale))}%` }}
                />
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-[10px] text-[#c7d1de] min-w-0" title={goalStatus.label}>
            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${goalDotClass}`} />
            <span className="truncate">Cel: {boardGoal.title}</span>
          </div>
        </button>

        {/* Kafelek 4: Wiadomości / Social */}
        <button
          type="button"
          onClick={() => onGoToTab(5)}
          className="fc-tile fc-card rounded-2xl p-3 sm:p-4 text-left flex flex-col justify-between gap-1.5 min-h-[108px]"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-sky-400 min-w-0">
              <MessageSquare size={14} className="shrink-0" />
              <span className="truncate">Wiadomości / Social</span>
            </span>
            <ChevronRight size={14} className="text-[#7b8799] shrink-0" />
          </div>
          <p className="text-[11px] text-[#d5dde8] leading-snug line-clamp-3">
            {latestPost ? latestPost.text : state.news}
          </p>
          <div className="text-[10px] text-[#7b8799] truncate">
            {latestPost ? latestPost.author : 'Biuro prasowe'}
          </div>
        </button>
      </div>

      {readyCount < 11 && !seasonOver && (
        <div className="rounded-2xl bg-amber-500/12 border border-amber-400/40 px-4 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm">
          <span className="text-amber-200">
            Wyjściowa jedenastka nie jest pełna ({readyCount}/11). Uzupełnij skład przed meczem.
          </span>
          <button
            type="button"
            onClick={() => onGoToTab(1)}
            className="h-9 px-3.5 rounded-xl bg-amber-400 text-[#0A0D12] font-semibold text-xs whitespace-nowrap shrink-0"
          >
            Przejdź do składu
          </button>
        </div>
      )}

      {/* Urgent Event Banners (placed below Hero + Bento Grid so primary hub stays visible above the fold on iPhone) */}
      {!state.sponsor && state.sponsorOffers && state.sponsorOffers.length > 0 && (
        <section className="fc-tile rounded-2xl bg-gradient-to-r from-[#A3E635]/15 via-[#172219] to-[#131822] border border-[#A3E635]/50 px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#A3E635] text-[#0A0D12] grid place-items-center shrink-0">
              <Award size={19} />
            </div>
            <div className="min-w-0">
              <div className="font-display text-lg sm:text-xl text-[#A3E635] leading-tight">
                SPONSOR GŁÓWNY NA KOSZULKI — Wybierz ofertę na sezon {formatSeason(state.season)}
              </div>
              <p className="text-xs text-[#d5dde8]">
                3 propozycje na stole: Bezpieczny (gotówka z góry), Premiowy lub Młodzieżowy.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenSponsor}
            className="h-10 px-4 rounded-xl bg-[#A3E635] hover:bg-[#b8f052] text-[#0A0D12] text-xs font-bold whitespace-nowrap shrink-0"
          >
            Wybierz sponsora
          </button>
        </section>
      )}

      {state.pressPending && (
        <section className="fc-tile rounded-2xl bg-gradient-to-r from-sky-500/15 via-[#141c28] to-[#131822] border border-sky-400/50 px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-sky-400 text-[#0A0D12] grid place-items-center shrink-0">
              <Mic size={19} />
            </div>
            <div className="min-w-0">
              <div className="font-display text-lg sm:text-xl text-sky-300 leading-tight">
                KONFERENCJA PRASOWA — {state.pressPending.outlet}
              </div>
              <p className="text-xs text-[#d5dde8] line-clamp-1">
                {state.pressPending.question}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenPress}
            className="h-10 px-4 rounded-xl bg-sky-400 hover:bg-sky-300 text-[#0A0D12] text-xs font-bold whitespace-nowrap shrink-0"
          >
            Odpowiedz dziennikarzom
          </button>
        </section>
      )}

      {state.intl?.callupPendingBreak && (
        <section className="fc-tile rounded-2xl bg-gradient-to-r from-amber-500/20 via-[#1f1a10] to-[#131822] border border-amber-400/60 px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-400 text-[#0A0D12] grid place-items-center shrink-0">
              <Flag size={19} />
            </div>
            <div className="min-w-0">
              <div className="font-display text-lg sm:text-xl text-amber-300 leading-tight">
                PRZERWA REPREZENTACYJNA — Obowiązkowe powołania ({getNation(state.intl.nationCode).flag} {getNation(state.intl.nationCode).name})
              </div>
              <p className="text-xs text-[#d5dde8]">
                Rozgrywki ligowe zostały wstrzymane. Powołaj 23–26 zdrowych zawodników na zgrupowanie!
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onGoToTab(6)}
            className="h-10 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0A0D12] text-xs font-bold whitespace-nowrap shrink-0"
          >
            Otwórz powołania
          </button>
        </section>
      )}

      {deadlineRound && !seasonOver && (
        <section className="fc-tile rounded-2xl bg-gradient-to-r from-amber-500/20 via-[#1b1912] to-[#131822] border border-amber-400/50 px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-400 text-[#0A0D12] grid place-items-center shrink-0">
              <Clock size={19} />
            </div>
            <div className="min-w-0">
              <div className="font-display text-lg sm:text-xl text-amber-300 leading-tight">
                DEADLINE DAY — Ostatni dzień okienka transferowego
              </div>
              <p className="text-xs text-[#d5dde8]">
                {state.deadline?.done
                  ? 'Okno zamknięte o 00:00. Sprawdź podsumowanie ruchów.'
                  : 'Odliczanie 08:00 → 00:00, oferty last-minute i okazje w obniżonej cenie.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenDeadline}
            className="h-10 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0A0D12] text-xs font-bold whitespace-nowrap shrink-0"
          >
            {state.deadline?.done ? 'Podsumowanie dnia' : 'Otwórz Deadline Day'}
          </button>
        </section>
      )}

      {state.intlOffer && !state.intl && (() => {
        const offerCode = state.intlOffer;
        const offerNat = getNation(offerCode);
        return (
          <section className="fc-tile rounded-2xl bg-[#112018] border border-[#A3E635]/50 px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="text-2xl shrink-0">{offerNat.flag}</span>
              <div className="min-w-0">
                <div className="font-display text-lg sm:text-xl text-[#A3E635] leading-tight">
                  Oferta pracy: Selekcjoner reprezentacji {offerNat.name}
                </div>
                <p className="text-xs text-[#c7d1de]">
                  {offerNat.federation} proponuje równoległe prowadzenie kadry obok pracy w klubie {club.name}.
                </p>
              </div>
            </div>
            <div className="flex gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onAcceptIntlOffer(offerCode)}
                className="h-9 px-3.5 rounded-xl bg-[#A3E635] hover:bg-[#b8f052] text-[#0A0D12] text-xs font-bold"
              >
                Przyjmij kadrę
              </button>
              <button
                type="button"
                onClick={onDeclineIntlOffer}
                className="h-9 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-[#d5dde8] text-xs font-medium"
              >
                Odrzuć
              </button>
            </div>
          </section>
        );
      })()}

      {/* Incoming Transfer/Loan Offers & Shortlist Alerts */}
      {(incomingOffers.length > 0 || shortlistAlerts.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {incomingOffers.map((of) => (
            <section
              key={of.id}
              className="fc-card border-[#A3E635]/40 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-[#A3E635] uppercase tracking-wider">
                  {of.dealType === 'loan' ? 'Oferta wypożyczenia' : 'Oferta transferowa'} ·{' '}
                  {CLUBS[of.buyerClubId]?.name}
                </div>
                <div className="font-semibold text-sm text-[#f4f7f5] truncate mt-0.5">
                  {of.playerName} · <span className="text-[#A3E635] tabular-nums">{formatMoney(of.fee)}</span>
                  {of.loanBuyOption ? ` (wykup ${formatMoney(of.loanBuyOption)})` : ''}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onChangeState(respondToIncomingOffer(state, of.id, true))}
                  className="h-9 px-3.5 rounded-xl bg-[#A3E635] hover:bg-[#b8f052] text-[#0A0D12] text-xs font-bold"
                >
                  Akceptuj
                </button>
                <button
                  type="button"
                  onClick={() => onChangeState(respondToIncomingOffer(state, of.id, false))}
                  className="h-9 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-[#d5dde8] text-xs font-medium"
                >
                  Odrzuć
                </button>
              </div>
            </section>
          ))}

          {shortlistAlerts.map((al) => (
            <section
              key={al.id}
              className="fc-card border-amber-400/45 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-amber-300 flex items-center gap-1 uppercase tracking-wider">
                  <BellRing size={12} /> Alarm z Listy Życzeń
                </div>
                <div className="font-semibold text-sm text-[#f4f7f5] truncate mt-0.5 tabular-nums">
                  {CLUBS[al.rivalClubId]?.name} składa {formatMoney(al.rivalBid)} za {al.playerName}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onGoToTab(2)}
                className="h-9 px-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0A0D12] text-xs font-bold whitespace-nowrap shrink-0"
              >
                Przebij ofertę
              </button>
            </section>
          ))}
        </div>
      )}

      {/* Secondary Bento Row: Progress Bars, Form/News, Club Actions */}
      <div id="finanse-biuro" className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch scroll-mt-20">
        {/* Board Trust & Morale */}
        <section className="fc-card rounded-2xl p-5 space-y-4">
          <h2 className="font-display text-xl text-[#f4f7f5]">Nastroje i finanse</h2>
          <MeterBar
            label="Zaufanie zarządu"
            value={state.trust}
            hint="Spadek do 0% oznacza zakończenie współpracy."
          />
          <MeterBar
            label="Morale zespołu"
            value={state.morale}
            hint="Wyższe morale poprawia formę w meczu."
          />
          <div className="pt-3 border-t border-white/10 space-y-1.5 text-xs tabular-nums">
            <div className="flex items-center justify-between">
              <span className="text-[#9ca8ba]">Budżet · Tygodniówki</span>
              <span className={wages > state.wageCap ? 'text-red-400 font-semibold' : 'text-[#A3E635] font-semibold'}>
                {formatMoney(state.budget)} · {formatMoney(wages / 1000)}
              </span>
            </div>
            {state.sponsor && (
              <div className="flex items-center justify-between">
                <span className="text-[#9ca8ba]">Sponsor ({state.sponsor.name})</span>
                <span className="text-emerald-400 font-semibold">
                  +{formatMoney(state.sponsor.earnedTotal)}
                </span>
              </div>
            )}
          </div>
        </section>

        {/* News & Recent Form */}
        <section className="fc-card rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <h2 className="font-display text-xl text-[#f4f7f5]">Ostatnie wyniki</h2>
            <p className="text-sm text-[#c7d1de] leading-relaxed line-clamp-3">{state.news}</p>
          </div>

          {recentForm.length > 0 ? (
            <div className="pt-3 border-t border-white/10 space-y-2">
              {[...recentForm].reverse().slice(0, 3).map((rec, idx) => {
                const outcomeColor =
                  rec.outcome === 'W'
                    ? 'text-[#A3E635]'
                    : rec.outcome === 'R'
                      ? 'text-amber-300'
                      : 'text-red-400';
                return (
                  <div
                    key={`${rec.season}-${rec.round}-${idx}`}
                    className="flex items-center justify-between gap-2 text-xs tabular-nums"
                  >
                    <span className="text-[#7b8799] w-9 shrink-0">K.{rec.round}</span>
                    <span className="flex-1 text-[#d5dde8] truncate">
                      {CLUBS[rec.home].name} – {CLUBS[rec.away].name}
                    </span>
                    <span className="font-display text-base text-[#f4f7f5] shrink-0">
                      {rec.hg}:{rec.ag}
                    </span>
                    <span className={`font-bold w-4 text-right shrink-0 ${outcomeColor}`}>
                      {rec.outcome}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="pt-3 border-t border-white/10 text-xs text-[#7b8799]">
              Rozegrane wyniki pojawią się tutaj po pierwszej kolejce.
            </div>
          )}
        </section>

        {/* Club Actions & Shortcuts */}
        <section className="fc-card rounded-2xl p-5 flex flex-col justify-between gap-3">
          <div className="space-y-2.5">
            <h2 className="font-display text-xl text-[#f4f7f5]">Klub i biuro</h2>

            <button
              type="button"
              onClick={onOpenFacilities}
              className="fc-tile w-full h-11 px-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-medium text-[#f4f7f5] flex items-center justify-between"
            >
              <span className="flex items-center gap-2.5">
                <Building2 size={16} className="text-[#A3E635]" />
                Klub i Obiekty
              </span>
              <span className="text-xs text-[#9ca8ba] tabular-nums">
                Stadion {fac.stadium}/5 · Ośr. {fac.training}/5
              </span>
            </button>

            <button
              type="button"
              onClick={() => onGoToTab(2)}
              className="fc-tile w-full h-11 px-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-medium text-[#f4f7f5] flex items-center justify-between"
            >
              <span className="flex items-center gap-2.5">
                <ArrowLeftRight size={16} className="text-[#A3E635]" />
                Rynek transferowy
              </span>
              <span className={`text-xs font-semibold ${openWindow ? 'text-emerald-400' : 'text-[#9ca8ba]'}`}>
                {openWindow ? 'Otwarte' : 'Zamknięte'}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenKits}
              className="fc-tile w-full h-11 px-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-medium text-[#f4f7f5] flex items-center justify-between"
            >
              <span className="flex items-center gap-2.5">
                <Shirt size={16} className="text-[#A3E635]" />
                Stroje (3 komplety)
              </span>
              <span className="flex items-center gap-1">
                {([clubKits.home, clubKits.away, clubKits.third] as const).map((k, idx) => (
                  <span
                    key={idx}
                    className="w-3.5 h-3.5 rounded-full border border-white/40"
                    style={{
                      background: `linear-gradient(135deg, ${k.primary} 50%, ${k.secondary} 50%)`,
                    }}
                  />
                ))}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onGoToTab(3)}
              className="fc-tile w-full h-11 px-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-medium text-[#f4f7f5] flex items-center justify-between"
            >
              <span className="flex items-center gap-2.5">
                <GraduationCap size={16} className="text-emerald-400" />
                Akademia ({state.youth.length})
              </span>
              <ChevronRight size={15} className="text-[#7b8799]" />
            </button>

            <button
              type="button"
              onClick={onOpenDataPacks}
              className="fc-tile w-full h-11 px-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-medium text-[#f4f7f5] flex items-center justify-between"
            >
              <span className="flex items-center gap-2.5">
                <Cloud size={16} className="text-[#A3E635]" />
                Paczki Danych (Herby i Twarze)
              </span>
              <span className="text-xs font-semibold text-[#A3E635] tabular-nums">
                {downloadedCount}/{totalLeagues}
              </span>
            </button>

            <button
              type="button"
              onClick={handleSyncSquads}
              className="fc-tile w-full h-11 px-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-medium text-[#f4f7f5] flex items-center justify-between"
            >
              <span className="flex items-center gap-2.5 truncate">
                <RefreshCw size={15} className="text-[#A3E635] shrink-0" />
                <span className="truncate">Zsynchronizuj aktualne składy 2026/27</span>
              </span>
              {squadsSynced && (
                <span className="text-xs font-semibold text-emerald-400 shrink-0 ml-2">
                  Gotowe
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={handleRecalcValues}
              className="fc-tile w-full h-11 px-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-medium text-[#f4f7f5] flex items-center justify-between"
            >
              <span className="flex items-center gap-2.5 truncate">
                <Calculator size={15} className="text-[#A3E635] shrink-0" />
                <span className="truncate">Przelicz wyceny (Transfermarkt 2026/27)</span>
              </span>
              {valuesRecalculated && (
                <span className="text-xs font-semibold text-emerald-400 shrink-0 ml-2">
                  Gotowe
                </span>
              )}
            </button>

            <label className="flex items-center justify-between gap-2 h-11 px-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-medium text-[#d5dde8] cursor-pointer transition-colors">
              <span className="flex items-center gap-2.5 truncate">
                <Upload size={15} className="text-[#9ca8ba] shrink-0" />
                Wgraj własny herb
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>

            {state.crest && (
              <button
                type="button"
                onClick={onResetCrest}
                className="w-full h-9 px-3 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-[#9ca8ba] transition-colors"
              >
                Przywróć domyślny herb
              </button>
            )}
          </div>

          <CareerBackupPanel
            state={state}
            activeSlotId={activeSlotId}
            onImportCareer={onImportCareer}
            onError={onError}
            onQuitToMenu={onQuitToMenu}
          />

          <div className="pt-3 border-t border-white/10">
            {confirmReset ? (
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-[#d5dde8]">Usunąć obecny zapis?</span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onNewCareer();
                      setConfirmReset(false);
                    }}
                    className="h-9 px-3 rounded-xl bg-red-500 hover:bg-red-400 text-white text-xs font-semibold transition-colors"
                  >
                    Usuń
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="h-9 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-[#f4f7f5] text-xs font-medium transition-colors"
                  >
                    Anuluj
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="w-full h-10 px-3 rounded-xl bg-white/6 hover:bg-white/12 text-xs font-medium text-[#d5dde8] flex items-center justify-center gap-2 transition-colors"
              >
                <RotateCcw size={14} />
                Nowa kariera
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
