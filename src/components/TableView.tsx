import { useEffect, useMemo, useState } from 'react';
import { Award, Shield, Trophy } from 'lucide-react';
import { CLUBS, LEAGUES, POS_LABEL } from '../game/data';
import {
  getFixtures,
  getTopAssists,
  getTopCleanSheets,
  getTopScorers,
  getZone,
  sortedTableIds,
  totalRounds,
} from '../game/engine';
import { markPlayerPhotoBroken, prefetchLeagueBadges, usePlayerPhoto } from '../game/mediaCache';
import { buildChampionsLeagueBracket } from '../game/skHelpers';
import type { CareerState, Player, TournamentBracket } from '../game/types';
import { ClubBadge } from './ClubBadge';

interface TableViewProps {
  state: CareerState;
}

type CompId = 'league' | 'cup' | 'ucl';
type LeagueSubTab = 'standings' | 'scorers' | 'assists' | 'cleansheets';

function RankPlayerAvatar({
  player,
  clubId,
  size = 'md',
}: {
  player: Player;
  clubId: string;
  size?: 'sm' | 'md';
}) {
  const club = CLUBS[clubId];
  const [imgFailed, setImgFailed] = useState(false);
  const photoUrl = usePlayerPhoto(player.n, club?.name, true, true);

  useEffect(() => {
    setImgFailed(false);
  }, [photoUrl, player.id]);

  const cls = size === 'sm' ? 'w-8 h-8' : 'w-9 h-9';

  if (photoUrl && !imgFailed) {
    return (
      <div className={`relative ${cls} rounded-lg overflow-hidden bg-[#0A0D12]/80 border border-white/12 shrink-0`}>
        <img
          src={photoUrl}
          alt={player.n}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => {
            setImgFailed(true);
            markPlayerPhotoBroken(player.n);
          }}
          className="w-full h-full object-contain object-bottom"
        />
      </div>
    );
  }

  return (
    <div className={`${cls} rounded-lg bg-[#0A0D12]/80 border border-white/12 grid place-items-center shrink-0`}>
      <span className="font-display text-sm text-white">{player.num}</span>
    </div>
  );
}

function getZoneRowBg(zoneLabel: string, isMe: boolean): string {
  if (isMe) return 'bg-[#A3E635]/14 hover:bg-[#A3E635]/18';
  if (zoneLabel === 'Liga Mistrzów') return 'bg-sky-500/[0.08] hover:bg-sky-500/[0.13]';
  if (zoneLabel === 'Liga Europy') return 'bg-amber-500/[0.07] hover:bg-amber-500/[0.12]';
  if (zoneLabel === 'Liga Konferencji') return 'bg-emerald-500/[0.07] hover:bg-emerald-500/[0.12]';
  if (zoneLabel === 'Spadek') return 'bg-red-500/[0.10] hover:bg-red-500/[0.15]';
  if (zoneLabel.startsWith('Baraż')) return 'bg-purple-500/[0.08] hover:bg-purple-500/[0.13]';
  return 'hover:bg-white/[0.04]';
}

function BracketTree({ bracket, userClubId, userCrest }: { bracket: TournamentBracket; userClubId: string; userCrest: string | null }) {
  return (
    <div className="fc-card rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Trophy size={18} className="text-[#A3E635]" />
          <h3 className="font-display text-xl sm:text-2xl text-[#f4f7f5] leading-none">
            {bracket.title}
          </h3>
        </div>
        {bracket.championId && CLUBS[bracket.championId] && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-xs font-bold">
            <Trophy size={12} />
            Zwycięzca: {CLUBS[bracket.championId].name}
          </span>
        )}
      </div>

      <div className="overflow-x-auto pb-2">
        <div className="flex items-stretch gap-3 min-w-[780px]">
          {bracket.rounds.map((round) => (
            <div key={round.stage} className="flex-1 flex flex-col min-w-[180px]">
              <div className="text-center text-[11px] font-bold uppercase tracking-wider text-[#A3E635] pb-2 mb-2 border-b border-white/10">
                {round.label}
              </div>
              <div className="flex-1 flex flex-col justify-around gap-2.5">
                {round.matches.map((m) => {
                  const home = m.homeId ? CLUBS[m.homeId] : null;
                  const away = m.awayId ? CLUBS[m.awayId] : null;
                  const homeWon = m.played && m.winnerId === m.homeId;
                  const awayWon = m.played && m.winnerId === m.awayId;
                  const includesMe = m.homeId === userClubId || m.awayId === userClubId;

                  return (
                    <div
                      key={m.id}
                      className={`rounded-xl border overflow-hidden text-xs tabular-nums ${
                        includesMe
                          ? 'bg-[#17211b] border-[#A3E635]/55'
                          : 'bg-[#0A0D12]/80 border-white/10'
                      }`}
                    >
                      <div
                        className={`px-2.5 py-1.5 flex items-center justify-between gap-2 border-b border-white/[0.06] ${
                          homeWon ? 'text-[#A3E635] font-bold' : m.played ? 'text-[#8f9db2]' : 'text-[#e2e8f0]'
                        }`}
                      >
                        <span className="flex items-center gap-1.5 min-w-0">
                          {m.homeId ? (
                            <ClubBadge
                              id={m.homeId}
                              custom={m.homeId === userClubId ? userCrest : null}
                              size={16}
                            />
                          ) : (
                            <span className="w-4 h-4 rounded-full bg-white/10 shrink-0" />
                          )}
                          <span className="truncate">{home?.name || 'TBD'}</span>
                        </span>
                        <span className="shrink-0 font-display text-sm">
                          {m.played ? m.homeScore : '–'}
                        </span>
                      </div>
                      <div
                        className={`px-2.5 py-1.5 flex items-center justify-between gap-2 ${
                          awayWon ? 'text-[#A3E635] font-bold' : m.played ? 'text-[#8f9db2]' : 'text-[#e2e8f0]'
                        }`}
                      >
                        <span className="flex items-center gap-1.5 min-w-0">
                          {m.awayId ? (
                            <ClubBadge
                              id={m.awayId}
                              custom={m.awayId === userClubId ? userCrest : null}
                              size={16}
                            />
                          ) : (
                            <span className="w-4 h-4 rounded-full bg-white/10 shrink-0" />
                          )}
                          <span className="truncate">{away?.name || 'TBD'}</span>
                        </span>
                        <span className="shrink-0 font-display text-sm">
                          {m.played ? m.awayScore : '–'}
                        </span>
                      </div>
                      {m.penHome !== undefined && m.penAway !== undefined && (
                        <div className="px-2.5 py-0.5 bg-white/[0.04] text-[9px] text-center text-[#9ca8ba]">
                          Karne {m.penHome}:{m.penAway}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function TableView({ state }: TableViewProps) {
  const [comp, setComp] = useState<CompId>('league');
  const [viewMode, setViewMode] = useState<'table' | 'bracket'>('table');
  const [subTab, setSubTab] = useState<LeagueSubTab>('standings');

  const me = state.club;
  const league = LEAGUES[state.league];
  const order = useMemo(() => sortedTableIds(state.table), [state.table]);
  const topScorers = useMemo(() => getTopScorers(state, 20), [state]);
  const topAssists = useMemo(() => getTopAssists(state, 20), [state]);
  const topCleanSheets = useMemo(() => getTopCleanSheets(state, 20), [state]);
  const roundsTotal = totalRounds(state.league);
  const nextFixtures = state.round < roundsTotal ? getFixtures(state, state.round) : [];
  const uclBracket = useMemo(() => buildChampionsLeagueBracket(state), [state.season, state.round, state.club, state.league]);

  useEffect(() => {
    prefetchLeagueBadges(
      league.name,
      order.map((id) => CLUBS[id].name),
      league.country
    );
  }, [league.name, league.country, order]);

  const zoneLegend = useMemo(() => {
    const map = new Map<string, string>();
    order.forEach((_, i) => {
      const [label, color] = getZone(state.league, i, order.length);
      if (label && !map.has(label)) map.set(label, color);
    });
    return [...map.entries()];
  }, [order, state.league]);

  const activeBracket: TournamentBracket | null =
    comp === 'cup'
      ? state.cup?.bracket || null
      : comp === 'ucl'
        ? uclBracket
        : null;

  const leaderScorer = topScorers[0] || null;
  const leaderAssist = topAssists[0] || null;

  const renderRanking = (
    title: string,
    statHeader: string,
    emptyText: string,
    entries: Array<{ player: Player; clubId: string; value: number }>
  ) => (
    <div className="fc-card rounded-2xl overflow-hidden">
      <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2">
        <h3 className="font-display text-xl text-[#f4f7f5]">{title}</h3>
        <span className="text-xs text-[#9ca8ba] tabular-nums">TOP 20</span>
      </div>
      {entries.length === 0 ? (
        <div className="px-5 py-10 text-center text-sm text-[#9ca8ba]">{emptyText}</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm tabular-nums">
            <thead>
              <tr className="border-b border-white/10 text-[11px] text-[#9ca8ba]">
                <th className="py-2.5 px-2.5 text-center w-10">#</th>
                <th className="py-2.5 px-2.5 text-left">Zawodnik</th>
                <th className="py-2.5 px-2.5 text-left">Klub</th>
                <th className="py-2.5 px-2 text-center w-12">M</th>
                <th className="py-2.5 px-3 text-right w-16">{statHeader}</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry, idx) => {
                const isMe = entry.clubId === me;
                return (
                  <tr
                    key={`${entry.clubId}-${entry.player.id}`}
                    className={`border-b border-white/6 last:border-b-0 ${
                      isMe ? 'bg-[#A3E635]/12' : 'hover:bg-white/[0.04]'
                    }`}
                  >
                    <td className="py-2 px-2.5 text-center font-semibold text-[#9ca8ba]">
                      <span className={idx === 0 || isMe ? 'text-[#A3E635]' : ''}>{idx + 1}</span>
                    </td>
                    <td className="py-2 px-2.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <RankPlayerAvatar player={entry.player} clubId={entry.clubId} size="sm" />
                        <div className="min-w-0">
                          <div className={`text-xs sm:text-sm font-medium leading-tight ${isMe ? 'text-[#f4f7f5] font-semibold' : 'text-[#e6edf5]'}`}>
                            {entry.player.n}
                          </div>
                          <div className="text-[10px] text-[#7b8799]">
                            {POS_LABEL[entry.player.p]} · #{entry.player.num}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2 px-2.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <ClubBadge id={entry.clubId} custom={isMe ? state.crest : null} size={18} />
                        <span className="truncate max-w-[110px] sm:max-w-[160px] text-xs text-[#c7d1de]">
                          {CLUBS[entry.clubId]?.name}
                        </span>
                      </div>
                    </td>
                    <td className="py-2 px-2 text-center text-xs text-[#9ca8ba]">
                      {entry.player.apps || 0}
                    </td>
                    <td className="py-2 px-3 text-right font-display text-xl text-[#A3E635]">
                      {entry.value}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-3.5 pb-20 fc-view-enter">
      {/* Competition Switcher (Liga, Puchar, Liga Mistrzów) + View Mode Toggle (Tabela vs Drabinka) */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl text-[#f4f7f5] leading-none">
              {comp === 'league'
                ? league.name
                : comp === 'cup'
                  ? state.cup?.name || 'Puchar krajowy'
                  : 'Liga Mistrzów'}
            </h2>
            <p className="text-xs text-[#9ca8ba] mt-0.5 tabular-nums">
              {league.country} · Kolejka {Math.min(state.round, roundsTotal)}/{roundsTotal}
            </p>
          </div>

          <div className="inline-flex p-0.5 rounded-xl bg-[#131822] border border-white/10">
            <button
              type="button"
              onClick={() => {
                setViewMode('table');
                setComp('league');
              }}
              className={`h-8 px-3 rounded-lg text-xs font-semibold whitespace-nowrap ${
                viewMode === 'table'
                  ? 'bg-[#A3E635] text-[#0A0D12]'
                  : 'text-[#9ca8ba] hover:text-white'
              }`}
            >
              Tabela ligowa
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode('bracket');
                if (comp === 'league') setComp('cup');
              }}
              className={`h-8 px-3 rounded-lg text-xs font-semibold whitespace-nowrap ${
                viewMode === 'bracket'
                  ? 'bg-[#A3E635] text-[#0A0D12]'
                  : 'text-[#9ca8ba] hover:text-white'
              }`}
            >
              Drabinka pucharowa
            </button>
          </div>
        </div>

        {/* Competition Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {(
            [
              ['league', 'Liga krajowa', Trophy],
              ['cup', state.cup?.name || 'Puchar krajowy', Shield],
              ['ucl', 'Liga Mistrzów', Award],
            ] as const
          ).map(([id, label, Icon]) => {
            const active = comp === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setComp(id);
                  setViewMode(id === 'league' ? 'table' : 'bracket');
                }}
                className={`h-9 px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-emerald-500/20 border-[#A3E635]/60 text-[#A3E635]'
                    : 'bg-[#131822] border-white/10 text-[#cbd5e1] hover:border-white/25'
                }`}
              >
                <Icon size={13} />
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content */}
      {viewMode === 'bracket' || comp !== 'league' ? (
        activeBracket ? (
          <BracketTree bracket={activeBracket} userClubId={me} userCrest={state.crest} />
        ) : (
          <div className="fc-card rounded-2xl p-8 text-center text-sm text-[#9ca8ba]">
            Drabinka pucharowa nie jest jeszcze dostępna w tym trybie.
          </div>
        )
      ) : (
        <div className="space-y-3">
          {/* Sub Tabs */}
          <div className="inline-flex w-full sm:w-auto p-1 rounded-xl bg-[#131822] border border-white/10 overflow-x-auto">
            {(
              [
                ['standings', 'Tabela'],
                ['scorers', 'Strzelcy'],
                ['assists', 'Asysty'],
                ['cleansheets', 'Czyste konta'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSubTab(id)}
                className={`flex-1 sm:flex-none h-8 px-3 rounded-lg text-xs font-semibold whitespace-nowrap ${
                  subTab === id
                    ? 'bg-white/12 text-[#A3E635]'
                    : 'text-[#9ca8ba] hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {subTab === 'standings' ? (
            <>
              <div className="fc-card rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs sm:text-sm text-center tabular-nums">
                    <thead>
                      <tr className="border-b border-white/10 text-[11px] text-[#9ca8ba] bg-[#0A0D12]/50">
                        <th className="py-2.5 px-2 w-10">#</th>
                        <th className="py-2.5 px-2 text-left">Klub</th>
                        <th className="py-2.5 px-1.5">M</th>
                        <th className="py-2.5 px-1.5">W</th>
                        <th className="py-2.5 px-1.5">R</th>
                        <th className="py-2.5 px-1.5">P</th>
                        <th className="py-2.5 px-2">BR</th>
                        <th className="py-2.5 px-2.5 font-bold">Pkt</th>
                      </tr>
                    </thead>
                    <tbody>
                      {order.map((id, idx) => {
                        const row = state.table[id];
                        const [zoneLabel, zoneColor] = getZone(state.league, idx, order.length);
                        const isMe = id === me;
                        const form = state.clubForm?.[id] || [];
                        const dots = Array.from({ length: 5 }, (_, k) => {
                          const offset = Math.max(0, 5 - form.length);
                          return k < offset ? null : form[k - offset] || null;
                        });

                        return (
                          <tr
                            key={id}
                            className={`border-b border-white/[0.06] last:border-b-0 transition-colors ${getZoneRowBg(zoneLabel, isMe)}`}
                          >
                            <td className="py-2 px-2 whitespace-nowrap">
                              <span
                                className="inline-flex items-center gap-1.5"
                                title={zoneLabel || undefined}
                              >
                                <span
                                  className="w-1.5 h-5 rounded-full shrink-0"
                                  style={{ backgroundColor: zoneColor }}
                                />
                                <span className={isMe ? 'font-bold text-[#A3E635]' : 'text-[#c7d1de]'}>
                                  {idx + 1}
                                </span>
                              </span>
                            </td>
                            <td className="py-2 px-2 text-left">
                              <div className="flex items-center gap-2 min-w-0">
                                <ClubBadge id={id} custom={isMe ? state.crest : null} size={22} />
                                <div className="min-w-0">
                                  <div
                                    className={`text-xs sm:text-sm leading-tight truncate max-w-[140px] sm:max-w-[230px] ${
                                      isMe ? 'font-bold text-[#f4f7f5]' : 'text-[#e2e8f0]'
                                    }`}
                                  >
                                    {CLUBS[id].name}
                                  </div>
                                  <div className="flex items-center gap-1 mt-0.5">
                                    {dots.map((d, dIdx) => (
                                      <span
                                        key={dIdx}
                                        className={`w-1.5 h-1.5 rounded-full ${
                                          d === 'W'
                                            ? 'bg-emerald-400'
                                            : d === 'D'
                                              ? 'bg-slate-400'
                                              : d === 'L'
                                                ? 'bg-red-500'
                                                : 'bg-white/15'
                                        }`}
                                      />
                                    ))}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="py-2 px-1.5 text-[#9ca8ba]">{row[0]}</td>
                            <td className="py-2 px-1.5 text-[#d5dde8]">{row[1]}</td>
                            <td className="py-2 px-1.5 text-[#9ca8ba]">{row[2]}</td>
                            <td className="py-2 px-1.5 text-[#9ca8ba]">{row[3]}</td>
                            <td className="py-2 px-2 text-[#cbd5e1]">
                              {row[4]}:{row[5]}
                            </td>
                            <td
                              className={`py-2 px-2.5 font-display text-lg leading-none ${
                                isMe ? 'text-[#A3E635]' : 'text-[#f4f7f5]'
                              }`}
                            >
                              {row[6]}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {zoneLegend.length > 0 && (
                <div className="flex flex-wrap gap-x-3.5 gap-y-1 text-[11px] text-[#9ca8ba] px-1">
                  {zoneLegend.map(([label, color]) => (
                    <span key={label} className="inline-flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: color }}
                      />
                      {label}
                    </span>
                  ))}
                </div>
              )}

              {nextFixtures.length > 0 && (
                <div className="fc-card rounded-2xl p-4 space-y-2.5">
                  <h3 className="font-display text-lg text-[#f4f7f5]">
                    Terminarz · Kolejka {state.round + 1}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {nextFixtures.map(([home, away]) => {
                      const mine = home === me || away === me;
                      return (
                        <div
                          key={`${home}-${away}`}
                          className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs ${
                            mine
                              ? 'bg-[#A3E635]/10 border-[#A3E635]/50 text-[#f4f7f5] font-medium'
                              : 'bg-[#0A0D12]/60 border-white/8 text-[#c7d1de]'
                          }`}
                        >
                          <span className="truncate flex-1 text-right">{CLUBS[home].name}</span>
                          <span className="text-[#7b8799] shrink-0">vs</span>
                          <span className="truncate flex-1">{CLUBS[away].name}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          ) : subTab === 'scorers' ? (
            renderRanking(
              'Najlepsi strzelcy',
              'Gole',
              'Brak bramek w tym sezonie. Rozegraj pierwszą kolejkę!',
              topScorers.map((e) => ({ player: e.player, clubId: e.clubId, value: e.goals }))
            )
          ) : subTab === 'assists' ? (
            renderRanking(
              'Najlepsi asystenci',
              'Asysty',
              'Brak asyst w tym sezonie. Rozegraj kolejną kolejkę!',
              topAssists
            )
          ) : (
            renderRanking(
              'Czyste konta bramkarzy',
              'CK',
              'Brak czystych kont w tym sezonie.',
              topCleanSheets
            )
          )}
        </div>
      )}

      {/* Sticky Bottom Leaders Bar: Lider Strzelców & Lider Asyst */}
      {(leaderScorer || leaderAssist) && (
        <div className="fixed bottom-0 inset-x-0 z-30 pb-safe bg-[#0A0D12]/95 backdrop-blur-md border-t border-white/12 px-3 sm:px-6 py-2">
          <div className="max-w-[1360px] mx-auto grid grid-cols-2 gap-2.5 sm:gap-4">
            <button
              type="button"
              onClick={() => {
                setComp('league');
                setViewMode('table');
                setSubTab('scorers');
              }}
              className="flex items-center gap-2 min-w-0 text-left rounded-xl bg-[#131822] border border-white/10 px-2.5 py-1.5 hover:border-[#A3E635]/40 transition-colors"
            >
              {leaderScorer ? (
                <>
                  <RankPlayerAvatar player={leaderScorer.player} clubId={leaderScorer.clubId} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[9px] uppercase tracking-wider text-[#A3E635] font-bold">
                      Lider strzelców
                    </div>
                    <div className="text-xs font-semibold text-[#f4f7f5] truncate flex items-center gap-1">
                      <ClubBadge id={leaderScorer.clubId} size={13} />
                      <span className="truncate">{leaderScorer.player.n}</span>
                    </div>
                  </div>
                  <span className="font-display text-xl text-[#A3E635] tabular-nums shrink-0">
                    {leaderScorer.goals}
                  </span>
                </>
              ) : (
                <span className="text-xs text-[#8f9db2]">Brak strzelców</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setComp('league');
                setViewMode('table');
                setSubTab('assists');
              }}
              className="flex items-center gap-2 min-w-0 text-left rounded-xl bg-[#131822] border border-white/10 px-2.5 py-1.5 hover:border-emerald-400/40 transition-colors"
            >
              {leaderAssist ? (
                <>
                  <RankPlayerAvatar player={leaderAssist.player} clubId={leaderAssist.clubId} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[9px] uppercase tracking-wider text-emerald-400 font-bold">
                      Lider asyst
                    </div>
                    <div className="text-xs font-semibold text-[#f4f7f5] truncate flex items-center gap-1">
                      <ClubBadge id={leaderAssist.clubId} size={13} />
                      <span className="truncate">{leaderAssist.player.n}</span>
                    </div>
                  </div>
                  <span className="font-display text-xl text-emerald-400 tabular-nums shrink-0">
                    {leaderAssist.value}
                  </span>
                </>
              ) : (
                <span className="text-xs text-[#8f9db2]">Brak asyst</span>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
