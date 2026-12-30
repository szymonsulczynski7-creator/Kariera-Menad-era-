import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ChevronRight, Cloud, Flag, Search, Shield } from 'lucide-react';
import {
  CLUBS,
  CLUB_IDS,
  LEAGUES,
  REAL_SQUADS,
  formatMoney,
  norm,
} from '../game/data';
import { useDataPacks } from '../game/dataPacks';
import { STADIUM_BANNER_SRC } from '../game/engine';
import { prefetchLeagueBadges } from '../game/mediaCache';
import { NATIONAL_TEAMS } from '../game/nations';
import { ClubBadge } from './ClubBadge';

interface ClubSelectProps {
  onSelectClub: (clubId: string) => void;
  onSelectNation: (nationCode: string) => void;
  onOpenDataPacks?: () => void;
}

export function ClubSelect({ onSelectClub, onSelectNation, onOpenDataPacks }: ClubSelectProps) {
  const { downloadedCount, totalLeagues, progress: packProgress } = useDataPacks();
  const [careerMode, setCareerMode] = useState<'club' | 'national'>('club');
  const [confedFilter, setConfedFilter] = useState<string>('ALL');
  const [selectedLeagueId, setSelectedLeagueId] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<'ovr' | 'budget' | 'name'>('ovr');

  const trimmedQuery = query.trim();
  const isSearching = trimmedQuery.length > 0;
  const activeLeague =
    selectedLeagueId !== null ? LEAGUES.find((l) => l.id === selectedLeagueId) || null : null;

  const leagueStats = useMemo(
    () =>
      LEAGUES.map((league) => {
        const clubs = CLUB_IDS.filter((id) => CLUBS[id].leagueId === league.id);
        const avgOvr = clubs.length
          ? Math.round(clubs.reduce((acc, id) => acc + CLUBS[id].ovr, 0) / clubs.length)
          : 0;
        return {
          ...league,
          clubCount: clubs.length,
          avgOvr,
        };
      }),
    []
  );

  const visibleClubs = useMemo(() => {
    const q = norm(trimmedQuery);
    const list = CLUB_IDS.filter((id) => {
      const club = CLUBS[id];
      const league = LEAGUES[club.leagueId];
      if (!isSearching && selectedLeagueId !== null && club.leagueId !== selectedLeagueId) {
        return false;
      }
      if (!q) return true;
      return norm(`${club.name} ${league.name} ${league.country}`).includes(q);
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'budget') return CLUBS[b].budget - CLUBS[a].budget;
      if (sortBy === 'name') return CLUBS[a].name.localeCompare(CLUBS[b].name, 'pl');
      return CLUBS[b].ovr - CLUBS[a].ovr || CLUBS[b].budget - CLUBS[a].budget;
    });
  }, [trimmedQuery, isSearching, selectedLeagueId, sortBy]);

  const showClubGrid = selectedLeagueId !== null || isSearching;

  useEffect(() => {
    if (!activeLeague) return;
    const names = CLUB_IDS.filter((id) => CLUBS[id].leagueId === activeLeague.id).map(
      (id) => CLUBS[id].name
    );
    prefetchLeagueBadges(activeLeague.name, names, activeLeague.country);
  }, [activeLeague]);

  const handleBackToLeagues = () => {
    setSelectedLeagueId(null);
    setQuery('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#090c10] text-[#f4f7f5]">
      {/* FC 27 Style Career Header */}
      <section className="relative overflow-hidden border-b border-[#262e3d] pt-safe">
        <img
          src={STADIUM_BANNER_SRC}
          alt="Stadion piłkarski nocą"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-40"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.display = 'none';
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#090c10] via-[#090c10]/85 to-[#090c10]/70" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#090c10] via-transparent to-[#090c10]/35" />

        <div className="relative max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-9 sm:py-12 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#39ff88] tracking-wide tabular-nums">
                Tryb kariery menedżera · {LEAGUES.length} lig europejskich · {CLUB_IDS.length} klubów
              </p>
              <h1
                className="font-display text-4xl sm:text-5xl lg:text-6xl leading-[0.95] text-[#f4f7f5] tracking-tight"
                style={{ textWrap: 'balance' }}
              >
                Ławka trenerska
              </h1>
              <p className="text-[#c7d1de] text-sm sm:text-base max-w-xl">
                {careerMode === 'national'
                  ? `Wybierz jedną z ${NATIONAL_TEAMS.length} reprezentacji narodowych, powołuj gwiazdy i walcz o mistrzostwo.`
                  : showClubGrid
                    ? activeLeague && !isSearching
                      ? `Krok 2 z 2 — Wybierz klub z ligi ${activeLeague.name} (${activeLeague.country}).`
                      : 'Wyniki wyszukiwania we wszystkich 15 ligach.'
                    : 'Krok 1 z 2 — Wybierz jedną z 15 lig europejskich lub wyszukaj klub po nazwie.'}
              </p>
            </div>

            {onOpenDataPacks && (
              <button
                type="button"
                onClick={onOpenDataPacks}
                className="self-start sm:self-auto h-11 px-4 rounded-xl bg-[#131822]/95 hover:bg-[#1a2232] border border-[#2c3648] hover:border-[#A3E635]/60 text-[#f4f7f5] flex items-center gap-2.5 transition-colors shrink-0 shadow-lg"
              >
                <Cloud
                  size={18}
                  className={packProgress?.active ? 'text-[#A3E635] animate-pulse' : 'text-[#A3E635]'}
                />
                <span className="text-sm font-semibold whitespace-nowrap">Paczki danych</span>
                <span className="px-2 py-0.5 rounded-md bg-[#A3E635]/15 text-[#A3E635] text-xs font-bold tabular-nums">
                  {downloadedCount}/{totalLeagues}
                </span>
              </button>
            )}
          </div>

          {/* Mode Switcher: Club Career vs National Team Only */}
          <div className="inline-flex items-center gap-1.5 p-1 bg-[#12161e]/95 border border-[#2c3648] rounded-xl">
            <button
              type="button"
              onClick={() => {
                setCareerMode('club');
                setQuery('');
              }}
              className={`h-10 px-4 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap ${
                careerMode === 'club'
                  ? 'bg-[#39ff88] text-[#07110b]'
                  : 'text-[#c7d1de] hover:text-white'
              }`}
            >
              <Shield size={15} />
              Kariera Klubowa (15 lig)
            </button>
            <button
              type="button"
              onClick={() => {
                setCareerMode('national');
                setQuery('');
              }}
              className={`h-10 px-4 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap ${
                careerMode === 'national'
                  ? 'bg-[#39ff88] text-[#07110b]'
                  : 'text-[#c7d1de] hover:text-white'
              }`}
            >
              <Flag size={15} />
              Tylko Reprezentacja ({NATIONAL_TEAMS.length})
            </button>
          </div>

          {/* Persistent Quick Search Bar at the top */}
          <div className="max-w-xl relative">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7b8799] pointer-events-none"
              aria-hidden="true"
            />
            <input
              aria-label={careerMode === 'national' ? 'Szukaj reprezentacji' : 'Szukaj klubu'}
              placeholder={
                careerMode === 'national'
                  ? 'Szukaj reprezentacji po nazwie lub federacji...'
                  : 'Szybkie wyszukiwanie klubu po nazwie...'
              }
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full h-11 pl-10 pr-24 rounded-md bg-[#12161e]/95 border border-[#2c3648] text-base sm:text-sm text-[#f4f7f5] placeholder:text-[#7b8799] focus:outline-none focus:border-[#39ff88]"
            />
            {isSearching && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#39ff88] hover:underline"
              >
                Wyczyść
              </button>
            )}
          </div>
        </div>
      </section>

      <main className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-[calc(2rem+env(safe-area-inset-bottom,0px))] space-y-5">
        {careerMode === 'national' ? (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="font-display text-xl text-[#f4f7f5] tabular-nums">
                Wybierz reprezentację narodową ({NATIONAL_TEAMS.length})
              </span>
              <div className="flex flex-wrap items-center gap-1 p-1 bg-[#12161e] border border-[#262e3d] rounded-lg">
                {(['ALL', 'UEFA', 'CONMEBOL', 'CAF', 'CONCACAF', 'AFC', 'OFC'] as const).map((cf) => (
                  <button
                    key={cf}
                    type="button"
                    onClick={() => setConfedFilter(cf)}
                    className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors whitespace-nowrap ${
                      confedFilter === cf
                        ? 'bg-[#39ff88] text-[#07110b]'
                        : 'text-[#a9b4c4] hover:text-white'
                    }`}
                  >
                    {cf === 'ALL' ? `Wszystkie (${NATIONAL_TEAMS.length})` : cf}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
              {NATIONAL_TEAMS.filter((n) => {
                if (confedFilter !== 'ALL' && n.confed !== confedFilter) return false;
                if (!isSearching) return true;
                return norm(`${n.name} ${n.federation} ${n.confed}`).includes(norm(trimmedQuery));
              }).map((nat) => (
                <button
                  key={nat.code}
                  type="button"
                  onClick={() => onSelectNation(nat.code)}
                  className="group bg-[#12161e] hover:bg-[#191f2a] border border-[#262e3d] hover:border-[#39ff88] rounded-lg p-4 flex flex-col items-center text-center transition-colors focus-visible:outline-2 focus-visible:outline-[#39ff88]"
                >
                  <div
                    className="w-14 h-14 rounded-xl grid place-items-center text-3xl border border-white/20 transition-transform duration-150 group-hover:scale-105"
                    style={{
                      background: `linear-gradient(135deg, ${nat.color1}, ${nat.color2})`,
                    }}
                  >
                    {nat.flag}
                  </div>
                  <div className="font-display text-lg text-[#f4f7f5] mt-2.5 leading-tight truncate w-full">
                    {nat.name}
                  </div>
                  <div className="text-[11px] text-[#8793a6] mt-0.5 truncate w-full">
                    {nat.federation} · {nat.confed}
                  </div>
                  <div className="mt-2 pt-2 border-t border-[#262e3d] w-full flex items-center justify-between text-xs tabular-nums">
                    <span className="text-[#8793a6]">Rep.</span>
                    <span className="font-bold text-[#39ff88]">{nat.reputation}</span>
                  </div>
                </button>
              ))}
            </div>
          </section>
        ) : !showClubGrid ? (
          /* Step 1: Full scrollable list of all 15 leagues in order */
          <section className="space-y-4">
            <div className="flex items-center justify-between text-xs text-[#a9b4c4] tabular-nums">
              <span className="font-display text-xl text-[#f4f7f5]">
                Wybierz ligę ({leagueStats.length})
              </span>
              <span>Od najsilniejszych po Ekstraklasę</span>
            </div>

            <div
              role="list"
              aria-label="Lista wszystkich 15 lig europejskich"
              className="space-y-2"
            >
              {leagueStats.map((league, idx) => (
                <button
                  key={league.id}
                  type="button"
                  onClick={() => {
                    setSelectedLeagueId(league.id);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="group w-full min-h-[64px] px-4 sm:px-5 py-3 rounded-lg bg-[#12161e] hover:bg-[#191f2a] border border-[#262e3d] hover:border-[#39ff88] flex items-center justify-between gap-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#39ff88]"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <span className="font-display text-2xl text-[#69758a] group-hover:text-[#39ff88] w-7 text-right shrink-0 tabular-nums transition-colors">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="font-display text-2xl text-[#f4f7f5] leading-tight truncate">
                        {league.name}
                      </div>
                      <div className="text-xs text-[#a9b4c4] mt-0.5 tabular-nums">
                        {league.country}
                        <span className="mx-1.5 text-[#556173]" aria-hidden="true">·</span>
                        {league.clubCount} klubów
                        <span className="mx-1.5 text-[#556173]" aria-hidden="true">·</span>
                        śr. OVR {league.avgOvr}
                      </div>
                    </div>
                  </div>

                  <span className="flex items-center gap-1.5 text-xs font-semibold text-[#8793a6] group-hover:text-[#39ff88] shrink-0 whitespace-nowrap transition-colors">
                    <span className="hidden sm:inline">Zobacz kluby</span>
                    <ChevronRight
                      size={18}
                      className="group-hover:translate-x-0.5 transition-transform"
                    />
                  </span>
                </button>
              ))}
            </div>
          </section>
        ) : (
          /* Step 2: Clubs inside chosen league (or live search results) */
          <section className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleBackToLeagues}
                  className="h-10 px-4 rounded-md bg-[#12161e] hover:bg-[#191f2a] border border-[#262e3d] hover:border-[#39ff88] text-sm font-semibold text-[#f4f7f5] inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                >
                  <ArrowLeft size={16} className="text-[#39ff88]" />
                  Wróć do wyboru ligi
                </button>

                <div className="min-w-0">
                  <h2 className="font-display text-2xl sm:text-3xl text-[#f4f7f5] leading-none">
                    {isSearching ? 'Wyszukiwanie klubów' : activeLeague?.name}
                  </h2>
                  <p className="text-xs text-[#a9b4c4] mt-1 tabular-nums">
                    {isSearching
                      ? `Znaleziono: ${visibleClubs.length}`
                      : `${activeLeague?.country} · ${visibleClubs.length} klubów`}
                  </p>
                </div>
              </div>

              <select
                aria-label="Sortuj kluby"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'ovr' | 'budget' | 'name')}
                className="h-10 px-3 rounded-md bg-[#12161e] border border-[#2c3648] text-base sm:text-sm text-[#f4f7f5] focus:outline-none focus:border-[#39ff88] shrink-0"
              >
                <option value="ovr">Sortuj: OVR</option>
                <option value="budget">Sortuj: budżet</option>
                <option value="name">Sortuj: alfabetycznie</option>
              </select>
            </div>

            {visibleClubs.length === 0 ? (
              <div className="bg-[#12161e] border border-[#262e3d] rounded-lg p-10 text-center space-y-2">
                <Shield size={32} className="mx-auto text-[#7b8799]" />
                <p className="font-semibold text-[#f4f7f5]">
                  Brak klubów pasujących do wyszukiwania
                </p>
                <p className="text-sm text-[#a9b4c4]">
                  Spróbuj wpisać inną nazwę klubu lub wróć do pełnej listy lig.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                {visibleClubs.map((id) => {
                  const club = CLUBS[id];
                  const league = LEAGUES[club.leagueId];
                  const hasRealSquad = Boolean(REAL_SQUADS[club.name]);
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onSelectClub(id)}
                      className="group bg-[#12161e] hover:bg-[#191f2a] border border-[#262e3d] hover:border-[#39ff88] rounded-lg p-4 flex flex-col items-center text-center transition-colors focus-visible:outline-2 focus-visible:outline-[#39ff88]"
                    >
                      <ClubBadge
                        id={id}
                        size={54}
                        className="transition-transform duration-150 group-hover:scale-105"
                      />
                      <div className="font-display text-lg text-[#f4f7f5] mt-3 leading-tight line-clamp-2 min-h-[2.3rem] flex items-center">
                        {club.name}
                      </div>
                      {isSearching && (
                        <div className="text-[11px] text-[#8793a6] mt-0.5 truncate w-full">
                          {league.name}
                        </div>
                      )}
                      <div className="mt-2.5 pt-2 border-t border-[#262e3d] w-full flex items-center justify-between text-xs tabular-nums">
                        <span className="font-bold text-[#39ff88]">OVR {club.ovr}</span>
                        <span className="text-[#c7d1de]">{formatMoney(club.budget)}</span>
                      </div>
                      {hasRealSquad && (
                        <span className="text-[10px] text-[#8793a6] mt-1.5">
                          Rzeczywista kadra
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
